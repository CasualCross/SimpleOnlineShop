using System.ComponentModel.DataAnnotations;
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
public class ProductsController(AppDbContext db) : ControllerBase
{
    private const int DefaultCategoryId = 99; // "Other"

    [HttpGet]
    public async Task<IActionResult> GetProducts(
        [FromQuery] string? search = null,
        [FromQuery] int? categoryId = null,
        [FromQuery] int[]? categoryIds = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 15,
        CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = db.Products
            .AsNoTracking()
            .Where(p => p.IsActive);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(p =>
                p.Title.ToLower().Contains(term) ||
                p.Description.ToLower().Contains(term));
        }

        if (categoryIds is { Length: > 0 })
        {
            query = query.Where(p => categoryIds.Contains(p.CategoryId));
        }
        else if (categoryId.HasValue)
        {
            query = query.Where(p => p.CategoryId == categoryId.Value);
        }

        var totalCount = await query.CountAsync(ct);
        var totalPages = Math.Max(1, (int)Math.Ceiling(totalCount / (double)pageSize));

        var items = await query
            .OrderByDescending(p => p.CreatedAt)
            .ThenByDescending(p => p.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(p => new ProductDto(
                p.Id,
                p.SellerId,
                p.Seller != null ? p.Seller.DisplayName : "Unknown Seller",
                p.CategoryId,
                p.Category != null ? p.Category.Name : "Other",
                p.Title,
                p.Description,
                p.PriceUsd,
                p.StockQuantity,
                p.MainImageUrl,
                p.GalleryImages
                    .OrderBy(g => g.DisplayOrder)
                    .Select(g => new ProductImageDto(g.Id, g.ImageUrl, g.DisplayOrder))
                    .ToList(),
                p.CreatedAt))
            .ToListAsync(ct);

        return Ok(new
        {
            items,
            page,
            pageSize,
            totalCount,
            totalPages
        });
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetProductById(Guid id, CancellationToken ct)
    {
        var product = await db.Products
            .AsNoTracking()
            .Where(p => p.Id == id && p.IsActive)
            .Select(p => new ProductDto(
                p.Id,
                p.SellerId,
                p.Seller != null ? p.Seller.DisplayName : "Unknown Seller",
                p.CategoryId,
                p.Category != null ? p.Category.Name : "Other",
                p.Title,
                p.Description,
                p.PriceUsd,
                p.StockQuantity,
                p.MainImageUrl,
                p.GalleryImages
                    .OrderBy(g => g.DisplayOrder)
                    .Select(g => new ProductImageDto(g.Id, g.ImageUrl, g.DisplayOrder))
                    .ToList(),
                p.CreatedAt))
            .FirstOrDefaultAsync(ct);

        return product is null ? NotFound(new { message = "Product not found." }) : Ok(product);
    }

    [Authorize]
    [HttpPost]
    public async Task<IActionResult> CreateProduct(
        [FromBody] UpsertProductRequest request,
        CancellationToken ct)
    {
        if (!TryGetCurrentUserId(out var sellerId))
        {
            return Unauthorized();
        }

        var seller = await db.Users
            .AsNoTracking()
            .Where(u => u.Id == sellerId)
            .Select(u => new { u.Id, u.DisplayName })
            .FirstOrDefaultAsync(ct);

        if (seller is null)
        {
            return Unauthorized(new { message = "User account not found." });
        }

        var validationError = await ValidateProductRequestAsync(request, ct);
        if (validationError is not null)
        {
            return BadRequest(new { message = validationError });
        }

        var targetCategoryId = request.CategoryId is > 0 ? request.CategoryId.Value : DefaultCategoryId;
        var categoryName = await db.Categories
            .Where(c => c.Id == targetCategoryId)
            .Select(c => c.Name)
            .FirstOrDefaultAsync(ct);

        if (categoryName is null)
        {
            return BadRequest(new { message = $"Category with Id {targetCategoryId} does not exist." });
        }

        var product = new Product
        {
            Title = request.Title.Trim(),
            Description = request.Description.Trim(),
            PriceUsd = decimal.Round(request.PriceUsd, 2),
            StockQuantity = request.StockQuantity,
            MainImageUrl = request.MainImageUrl.Trim(),
            CategoryId = targetCategoryId,
            SellerId = sellerId,
            IsActive = true
        };

        ApplyGalleryImages(product, request.GalleryImageUrls);

        db.Products.Add(product);
        await db.SaveChangesAsync(ct);

        var dto = new ProductDto(
            product.Id,
            product.SellerId,
            seller.DisplayName,
            product.CategoryId,
            categoryName,
            product.Title,
            product.Description,
            product.PriceUsd,
            product.StockQuantity,
            product.MainImageUrl,
            product.GalleryImages
                .OrderBy(g => g.DisplayOrder)
                .Select(g => new ProductImageDto(g.Id, g.ImageUrl, g.DisplayOrder))
                .ToList(),
            product.CreatedAt);

        return CreatedAtAction(nameof(GetProductById), new { id = product.Id }, dto);
    }

    [Authorize]
    [HttpPut("{id:guid}")]
    public async Task<IActionResult> UpdateProduct(
        Guid id,
        [FromBody] UpsertProductRequest request,
        CancellationToken ct)
    {
        if (!TryGetCurrentUserId(out var sellerId))
        {
            return Unauthorized();
        }

        var product = await db.Products
            .Include(p => p.GalleryImages)
            .Include(p => p.Seller)
            .FirstOrDefaultAsync(p => p.Id == id && p.IsActive, ct);

        if (product is null)
        {
            return NotFound(new { message = "Product not found." });
        }

        if (product.SellerId != sellerId)
        {
            return Forbid();
        }

        var validationError = await ValidateProductRequestAsync(request, ct);
        if (validationError is not null)
        {
            return BadRequest(new { message = validationError });
        }

        var targetCategoryId = request.CategoryId is > 0 ? request.CategoryId.Value : DefaultCategoryId;
        var categoryName = await db.Categories
            .Where(c => c.Id == targetCategoryId)
            .Select(c => c.Name)
            .FirstOrDefaultAsync(ct);

        if (categoryName is null)
        {
            return BadRequest(new { message = $"Category with Id {targetCategoryId} does not exist." });
        }

        product.Title = request.Title.Trim();
        product.Description = request.Description.Trim();
        product.PriceUsd = decimal.Round(request.PriceUsd, 2);
        product.StockQuantity = request.StockQuantity;
        product.MainImageUrl = request.MainImageUrl.Trim();
        product.CategoryId = targetCategoryId;

        db.ProductImages.RemoveRange(product.GalleryImages);
        product.GalleryImages.Clear();
        ApplyGalleryImages(product, request.GalleryImageUrls);

        await db.SaveChangesAsync(ct);

        var dto = new ProductDto(
            product.Id,
            product.SellerId,
            product.Seller?.DisplayName ?? "Unknown Seller",
            product.CategoryId,
            categoryName,
            product.Title,
            product.Description,
            product.PriceUsd,
            product.StockQuantity,
            product.MainImageUrl,
            product.GalleryImages
                .OrderBy(g => g.DisplayOrder)
                .Select(g => new ProductImageDto(g.Id, g.ImageUrl, g.DisplayOrder))
                .ToList(),
            product.CreatedAt);

        return Ok(dto);
    }

    [Authorize]
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteProduct(Guid id, CancellationToken ct)
    {
        if (!TryGetCurrentUserId(out var sellerId))
        {
            return Unauthorized();
        }

        var product = await db.Products.FirstOrDefaultAsync(p => p.Id == id && p.IsActive, ct);
        if (product is null)
        {
            return NotFound(new { message = "Product not found." });
        }

        if (product.SellerId != sellerId)
        {
            return Forbid();
        }

        product.IsActive = false;
        await db.SaveChangesAsync(ct);

        return NoContent();
    }

    private Task<string?> ValidateProductRequestAsync(UpsertProductRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
            return Task.FromResult<string?>("Title is required.");

        if (request.Title.Trim().Length > 150)
            return Task.FromResult<string?>("Title cannot exceed 150 characters.");

        if (string.IsNullOrWhiteSpace(request.Description))
            return Task.FromResult<string?>("Description is required.");

        if (request.PriceUsd <= 0)
            return Task.FromResult<string?>("PriceUsd must be greater than 0.");

        if (request.StockQuantity < 0)
            return Task.FromResult<string?>("StockQuantity cannot be negative.");

        if (string.IsNullOrWhiteSpace(request.MainImageUrl))
            return Task.FromResult<string?>("MainImageUrl is required.");

        if (!IsValidHttpUrl(request.MainImageUrl))
            return Task.FromResult<string?>("MainImageUrl must be a valid http or https URL.");

        if (request.GalleryImageUrls is { Count: > 0 })
        {
            foreach (var url in request.GalleryImageUrls.Where(u => !string.IsNullOrWhiteSpace(u)))
            {
                if (!IsValidHttpUrl(url))
                    return Task.FromResult<string?>($"Invalid gallery image URL: {url.Trim()}");
            }
        }

        _ = ct;
        return Task.FromResult<string?>(null);
    }

    private static bool IsValidHttpUrl(string url) =>
        Uri.TryCreate(url.Trim(), UriKind.Absolute, out var uri) &&
        (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);

    private static void ApplyGalleryImages(Product product, List<string>? galleryUrls)
    {
        if (galleryUrls is not { Count: > 0 }) return;

        var order = 1;
        foreach (var url in galleryUrls
                     .Where(u => !string.IsNullOrWhiteSpace(u))
                     .Select(u => u.Trim())
                     .Distinct(StringComparer.OrdinalIgnoreCase))
        {
            product.GalleryImages.Add(new ProductImage
            {
                ImageUrl = url,
                DisplayOrder = order++
            });
        }
    }

    private bool TryGetCurrentUserId(out Guid userId)
    {
        var rawId = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);

        return Guid.TryParse(rawId, out userId);
    }
}

public sealed record UpsertProductRequest(
    [Required] string Title,
    [Required] string Description,
    decimal PriceUsd,
    int StockQuantity,
    [Required] string MainImageUrl,
    int? CategoryId,
    List<string>? GalleryImageUrls
);

public sealed record ProductImageDto(
    Guid Id,
    string ImageUrl,
    int DisplayOrder
);

public sealed record ProductDto(
    Guid Id,
    Guid SellerId,
    string SellerName,
    int CategoryId,
    string CategoryName,
    string Title,
    string Description,
    decimal PriceUsd,
    int StockQuantity,
    string MainImageUrl,
    List<ProductImageDto> GalleryImages,
    DateTime CreatedAt
);
