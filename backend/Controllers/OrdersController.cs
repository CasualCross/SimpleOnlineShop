using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SimpleOnlineShop.Api.Data;
using SimpleOnlineShop.Api.Models;

namespace SimpleOnlineShop.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class OrdersController(AppDbContext db) : ControllerBase
{
    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetOrderById(Guid id, CancellationToken ct)
    {
        var order = await db.Orders
            .AsNoTracking()
            .Include(o => o.OrderItems)
            .ThenInclude(oi => oi.Product)
            .Where(o => o.Id == id)
            .Select(o => new
            {
                o.Id,
                o.BuyerId,
                o.TotalUsd,
                o.Status,
                o.PaymentMethod,
                o.CryptoCurrency,
                o.CryptoTxHash,
                o.ShippingAddress,
                Items = o.OrderItems.Select(oi => new
                {
                    oi.Id,
                    oi.ProductId,
                    ProductTitle = oi.Product != null ? oi.Product.Title : null,
                    oi.Quantity,
                    oi.UnitPriceUsd
                })
            })
            .FirstOrDefaultAsync(ct);

        return order is null ? NotFound() : Ok(order);
    }

    [HttpPost]
    public async Task<IActionResult> CreateOrder([FromBody] CreateOrderRequest request, CancellationToken ct)
    {
        if (request.BuyerId == Guid.Empty)
            return BadRequest("BuyerId is required.");

        if (string.IsNullOrWhiteSpace(request.ShippingAddress))
            return BadRequest("ShippingAddress is required.");

        if (string.IsNullOrWhiteSpace(request.PaymentMethod))
            return BadRequest("PaymentMethod is required.");

        if (request.Items is null || request.Items.Count == 0)
            return BadRequest("At least one order item is required.");

        if (request.Items.Any(i => i.Quantity <= 0))
            return BadRequest("Each item quantity must be greater than 0.");

        var buyerExists = await db.Users.AnyAsync(u => u.Id == request.BuyerId, ct);
        if (!buyerExists)
            return BadRequest($"Buyer user with Id {request.BuyerId} does not exist.");

        var normalizedMethod = request.PaymentMethod.Trim().ToLowerInvariant();
        if (normalizedMethod is not ("card" or "crypto"))
            return BadRequest("PaymentMethod must be either 'card' or 'crypto'.");

        if (normalizedMethod == "crypto" && string.IsNullOrWhiteSpace(request.CryptoCurrency))
            return BadRequest("CryptoCurrency is required when PaymentMethod is 'crypto'.");

        // Consolidate duplicate product IDs in the request
        var requestedQuantities = request.Items
            .GroupBy(i => i.ProductId)
            .ToDictionary(g => g.Key, g => g.Sum(x => x.Quantity));

        var productIds = requestedQuantities.Keys.ToList();

        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        var products = await db.Products
            .Where(p => productIds.Contains(p.Id))
            .ToListAsync(ct);

        if (products.Count != productIds.Count)
        {
            await transaction.RollbackAsync(ct);
            var foundIds = products.Select(p => p.Id).ToHashSet();
            var missingIds = productIds.Where(id => !foundIds.Contains(id));
            return BadRequest($"Product(s) not found: {string.Join(", ", missingIds)}");
        }

        decimal totalUsd = 0m;
        var order = new Order
        {
            BuyerId = request.BuyerId,
            ShippingAddress = request.ShippingAddress.Trim(),
            PaymentMethod = normalizedMethod,
            CryptoCurrency = normalizedMethod == "crypto" ? request.CryptoCurrency!.Trim().ToUpperInvariant() : null,
            CryptoTxHash = normalizedMethod == "crypto" && !string.IsNullOrWhiteSpace(request.CryptoTxHash)
                ? request.CryptoTxHash.Trim()
                : null,
            Status = "Confirmed"
        };

        foreach (var product in products)
        {
            var qty = requestedQuantities[product.Id];

            if (product.StockQuantity < qty)
            {
                await transaction.RollbackAsync(ct);
                return BadRequest(
                    $"Insufficient stock for '{product.Title}' (Id {product.Id}). Requested: {qty}, Available: {product.StockQuantity}.");
            }

            product.StockQuantity -= qty;
            var lineTotal = decimal.Round(product.PriceUsd * qty, 2);
            totalUsd += lineTotal;

            order.OrderItems.Add(new OrderItem
            {
                ProductId = product.Id,
                Quantity = qty,
                UnitPriceUsd = product.PriceUsd
            });
        }

        order.TotalUsd = decimal.Round(totalUsd, 2);

        db.Orders.Add(order);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        return CreatedAtAction(nameof(GetOrderById), new { id = order.Id }, new
        {
            order.Id,
            order.BuyerId,
            order.TotalUsd,
            order.Status,
            order.PaymentMethod,
            order.CryptoCurrency,
            order.CryptoTxHash,
            order.ShippingAddress,
            Items = order.OrderItems.Select(oi => new
            {
                oi.Id,
                oi.ProductId,
                oi.Quantity,
                oi.UnitPriceUsd
            })
        });
    }
}

public sealed record CreateOrderRequest(
    Guid BuyerId,
    string ShippingAddress,
    string PaymentMethod,
    string? CryptoCurrency,
    string? CryptoTxHash,
    List<CreateOrderItemRequest> Items
);

public sealed record CreateOrderItemRequest(
    Guid ProductId,
    int Quantity
);