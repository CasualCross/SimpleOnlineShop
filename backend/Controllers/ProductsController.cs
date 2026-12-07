using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SimpleOnlineShop.Api.Data;
using SimpleOnlineShop.Api.Models;

namespace SimpleOnlineShop.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ProductsController(AppDbContext db) : ControllerBase
{
    private const int DefaultCategoryId = 99; // "Other"

    [HttpGet]
    public async Task<IActionResult> GetProducts(
        [FromQuery] string? search = null,
        [FromQuery] int? categoryId = null,
        [FromQuery] string? categorySlug = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 15,
        CancellationToken ct = default)
    {
        if (page < 1) page = 1;
        if (pageSize < 1) pageSize = 15;
        if (pageSize > 100) pageSize = 100;

        var query = db.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Include(p => p.GalleryImages)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(p =>
                p.Title.ToLower().Contains(term) ||
                p.Description.ToLower().Contains(term));
        }

        if (categoryId.HasValue)
        {
            query = query.Where(p => p.CategoryId == categoryId.Value);
        }
        else if (!string.IsNullOrWhiteSpace(categorySlug))
        {
            var normalizedSlug = categorySlug.Trim().ToLower();
            query = query.Where(p => p.Category != null && p.Category.Slug.ToLower() == normalizedSlug);
        }

        var totalCount = await query.CountAsync(ct);
        var totalPages = (int)Math.Ceiling(totalCount / (double)pageSize);

        var items = await query
            .OrderByDescending(p => p.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(p => new
            {
                p.Id,
                p.Title,
                p.Description,
                p.PriceUsd,
                p.StockQuantity,
                p.MainImageUrl,
                p.CategoryId,
                CategoryName = p.Category != null ? p.Category.Name : "Other",
                CategorySlug = p.Category != null ? p.Category.Slug : "other",
                p.SellerId,
                GalleryImages = p.GalleryImages.Select(g => new { g.Id, g.ImageUrl })
            })
            .ToListAsync(ct);

        return Ok(new
        {
            Items = items,
            Page = page,
            PageSize = pageSize,
            TotalCount = totalCount,
            TotalPages = totalPages
        });
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetProductById(Guid id, CancellationToken ct)
    {
        var product = await db.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Include(p => p.GalleryImages)
            .Where(p => p.Id == id)
            .Select(p => new
            {
                p.Id,
                p.Title,
                p.Description,
                p.PriceUsd,
                p.StockQuantity,
                p.MainImageUrl,
                p.CategoryId,
                CategoryName = p.Category != null ? p.Category.Name : "Other",
                CategorySlug = p.Category != null ? p.Category.Slug : "other",
                p.SellerId,
                GalleryImages = p.GalleryImages.Select(g => new { g.Id, g.ImageUrl })
            })
            .FirstOrDefaultAsync(ct);

        return product is null ? NotFound() : Ok(product);
    }

    [HttpPost]
    public async Task<IActionResult> CreateProduct([FromBody] CreateProductRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
            return BadRequest("Title is required.");

        if (request.PriceUsd <= 0)
            return BadRequest("PriceUsd must be greater than 0.");

        if (request.StockQuantity < 0)
            return BadRequest("StockQuantity cannot be negative.");

        if (string.IsNullOrWhiteSpace(request.MainImageUrl))
            return BadRequest("MainImageUrl is required.");

        if (request.SellerId == Guid.Empty)
            return BadRequest("SellerId is required.");

        var targetCategoryId = request.CategoryId is > 0 ? request.CategoryId.Value : DefaultCategoryId;
        var categoryExists = await db.Categories.AnyAsync(c => c.Id == targetCategoryId, ct);
        if (!categoryExists)
            return BadRequest($"Category with Id {targetCategoryId} does not exist.");

        var sellerExists = await db.Users.AnyAsync(u => u.Id == request.SellerId, ct);
        if (!sellerExists)
            return BadRequest($"Seller user with Id {request.SellerId} does not exist.");

        var product = new Product
        {
            Title = request.Title.Trim(),
            Description = request.Description.Trim(),
            PriceUsd = decimal.Round(request.PriceUsd, 2),
            StockQuantity = request.StockQuantity,
            MainImageUrl = request.MainImageUrl.Trim(),
            CategoryId = targetCategoryId,
            SellerId = request.SellerId
        };

        if (request.GalleryImageUrls is { Count: > 0 })
        {
            foreach (var url in request.GalleryImageUrls.Where(u => !string.IsNullOrWhiteSpace(u)))
            {
                product.GalleryImages.Add(new ProductImage
                {
                    ImageUrl = url.Trim()
                });
            }
        }

        db.Products.Add(product);
        await db.SaveChangesAsync(ct);

        return CreatedAtAction(nameof(GetProductById), new { id = product.Id }, new
        {
            product.Id,
            product.Title,
            product.Description,
            product.PriceUsd,
            product.StockQuantity,
            product.MainImageUrl,
            product.CategoryId,
            product.SellerId
        });
    }
}

public sealed record CreateProductRequest(
    string Title,
    string Description,
    decimal PriceUsd,
    int StockQuantity,
    string MainImageUrl,
    int? CategoryId,
    Guid SellerId,
    List<string>? GalleryImageUrls
);
