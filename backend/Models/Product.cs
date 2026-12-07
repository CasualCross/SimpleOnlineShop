namespace SimpleOnlineShop.Api.Models;

public class Product
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid SellerId { get; set; }
    public User? Seller { get; set; }

    public int CategoryId { get; set; }
    public Category? Category { get; set; }

    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public decimal PriceUsd { get; set; }
    public int StockQuantity { get; set; } = 1;
    public string MainImageUrl { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public List<ProductImage> GalleryImages { get; set; } = [];
    public List<OrderItem> OrderItems { get; set; } = [];
}