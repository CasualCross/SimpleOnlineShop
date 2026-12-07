namespace SimpleOnlineShop.Api.Models;

public class Order
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid BuyerId { get; set; }
    public User? Buyer { get; set; }

    public decimal TotalUsd { get; set; }
    public string Status { get; set; } = "Pending";
    public string PaymentMethod { get; set; } = "Simulated";
    public string? CryptoCurrency { get; set; }
    public string? CryptoTxHash { get; set; }
    public string ShippingAddress { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public List<OrderItem> OrderItems { get; set; } = [];
}