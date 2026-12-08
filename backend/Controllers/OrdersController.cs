using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SimpleOnlineShop.Api.Data;
using SimpleOnlineShop.Api.Models;

namespace SimpleOnlineShop.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class OrdersController(AppDbContext db) : ControllerBase
{
    [HttpGet("my")]
    public async Task<IActionResult> GetMyOrders(CancellationToken ct)
    {
        if (!TryGetCurrentUserId(out var buyerId))
        {
            return Unauthorized();
        }

        var orders = await db.Orders
            .AsNoTracking()
            .Where(o => o.BuyerId == buyerId)
            .OrderByDescending(o => o.CreatedAt)
            .ThenByDescending(o => o.Id)
            .Select(o => new OrderDto(
                o.Id,
                o.BuyerId,
                o.TotalUsd,
                o.Status,
                o.PaymentMethod,
                o.ShippingAddress,
                o.CreatedAt,
                o.OrderItems.Select(oi => new OrderItemDto(
                    oi.Id,
                    oi.ProductId,
                    oi.Product != null ? oi.Product.Title : "Unavailable Product",
                    oi.Product != null ? oi.Product.MainImageUrl : string.Empty,
                    oi.Quantity,
                    oi.UnitPriceUsd
                )).ToList()))
            .ToListAsync(ct);

        return Ok(orders);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetOrderById(Guid id, CancellationToken ct)
    {
        if (!TryGetCurrentUserId(out var buyerId))
        {
            return Unauthorized();
        }

        var order = await db.Orders
            .AsNoTracking()
            .Where(o => o.Id == id && o.BuyerId == buyerId)
            .Select(o => new OrderDto(
                o.Id,
                o.BuyerId,
                o.TotalUsd,
                o.Status,
                o.PaymentMethod,
                o.ShippingAddress,
                o.CreatedAt,
                o.OrderItems.Select(oi => new OrderItemDto(
                    oi.Id,
                    oi.ProductId,
                    oi.Product != null ? oi.Product.Title : "Unavailable Product",
                    oi.Product != null ? oi.Product.MainImageUrl : string.Empty,
                    oi.Quantity,
                    oi.UnitPriceUsd
                )).ToList()))
            .FirstOrDefaultAsync(ct);

        return order is null ? NotFound(new { message = "Order not found." }) : Ok(order);
    }

    [HttpPost]
    public async Task<IActionResult> CreateOrder([FromBody] CreateOrderRequest request, CancellationToken ct)
    {
        if (!TryGetCurrentUserId(out var buyerId))
        {
            return Unauthorized();
        }

        var buyerExists = await db.Users.AnyAsync(u => u.Id == buyerId, ct);
        if (!buyerExists)
        {
            return Unauthorized(new { message = "Buyer account not found." });
        }

        if (string.IsNullOrWhiteSpace(request.ShippingAddress))
        {
            return BadRequest(new { message = "Shipping address is required." });
        }

        if (request.Items is null || request.Items.Count == 0)
        {
            return BadRequest(new { message = "Order must contain at least one item." });
        }

        if (request.Items.Any(i => i.ProductId == Guid.Empty))
        {
            return BadRequest(new { message = "Each order item must specify a valid ProductId." });
        }

        if (request.Items.Any(i => i.Quantity <= 0))
        {
            return BadRequest(new { message = "Each item quantity must be greater than zero." });
        }

        var normalizedMethod = string.IsNullOrWhiteSpace(request.PaymentMethod)
            ? "Simulated"
            : request.PaymentMethod.Trim();

        // Consolidate duplicate product IDs in the request
        var requestedQuantities = request.Items
            .GroupBy(i => i.ProductId)
            .ToDictionary(g => g.Key, g => g.Sum(x => x.Quantity));

        var productIds = requestedQuantities.Keys.ToList();

        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        var products = await db.Products
            .Where(p => productIds.Contains(p.Id) && p.IsActive)
            .ToListAsync(ct);

        if (products.Count != productIds.Count)
        {
            await transaction.RollbackAsync(ct);
            return BadRequest(new { message = "One or more products were not found." });
        }

        decimal totalUsd = 0m;
        var order = new Order
        {
            BuyerId = buyerId,
            ShippingAddress = request.ShippingAddress.Trim(),
            PaymentMethod = normalizedMethod,
            CryptoCurrency = request.CryptoCurrency?.Trim(),
            CryptoTxHash = request.CryptoTxHash?.Trim(),
            Status = "Confirmed"
        };

        foreach (var product in products)
        {
            var qty = requestedQuantities[product.Id];

            if (product.StockQuantity < qty)
            {
                await transaction.RollbackAsync(ct);
                return BadRequest(new
                {
                    message = $"Insufficient stock for '{product.Title}'. Requested: {qty}, Available: {product.StockQuantity}."
                });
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

        var productLookup = products.ToDictionary(p => p.Id);
        var dto = new OrderDto(
            order.Id,
            order.BuyerId,
            order.TotalUsd,
            order.Status,
            order.PaymentMethod,
            order.ShippingAddress,
            order.CreatedAt,
            order.OrderItems.Select(oi =>
            {
                var product = productLookup[oi.ProductId];
                return new OrderItemDto(
                    oi.Id,
                    oi.ProductId,
                    product.Title,
                    product.MainImageUrl,
                    oi.Quantity,
                    oi.UnitPriceUsd);
            }).ToList());

        return CreatedAtAction(nameof(GetOrderById), new { id = order.Id }, dto);
    }

    private bool TryGetCurrentUserId(out Guid userId)
    {
        var rawId = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);

        return Guid.TryParse(rawId, out userId);
    }
}

public sealed record CreateOrderItemDto(Guid ProductId, int Quantity);

public sealed record CreateOrderRequest(
    string ShippingAddress,
    string? PaymentMethod,
    string? CryptoCurrency,
    string? CryptoTxHash,
    List<CreateOrderItemDto> Items
);

public sealed record OrderItemDto(
    Guid Id,
    Guid ProductId,
    string ProductTitle,
    string MainImageUrl,
    int Quantity,
    decimal UnitPriceUsd
);

public sealed record OrderDto(
    Guid Id,
    Guid BuyerId,
    decimal TotalUsd,
    string Status,
    string PaymentMethod,
    string ShippingAddress,
    DateTime CreatedAt,
    List<OrderItemDto> Items
);
