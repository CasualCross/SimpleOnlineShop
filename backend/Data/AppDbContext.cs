using Microsoft.EntityFrameworkCore;
using SimpleOnlineShop.Api.Models;

namespace SimpleOnlineShop.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<User> Users => Set<User>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<ProductImage> ProductImages => Set<ProductImage>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Category>(entity =>
        {
            entity.HasIndex(c => c.Slug).IsUnique();
            entity.Property(c => c.Name).HasMaxLength(50).IsRequired();
            entity.Property(c => c.Slug).HasMaxLength(50).IsRequired();

            entity.HasData(
                new Category { Id = 1, Name = "Electronics", Slug = "electronics", SortOrder = 1 },
                new Category { Id = 2, Name = "Books", Slug = "books", SortOrder = 2 },
                new Category { Id = 3, Name = "Clothing", Slug = "clothing", SortOrder = 3 },
                new Category { Id = 4, Name = "Home & Desk", Slug = "home-desk", SortOrder = 4 },
                new Category { Id = 99, Name = "Other", Slug = "other", SortOrder = 999 }
            );
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasIndex(u => u.Email).IsUnique();
            entity.HasIndex(u => u.GoogleSubjectId).IsUnique().HasFilter("\"GoogleSubjectId\" IS NOT NULL");
            entity.Property(u => u.Email).HasMaxLength(255).IsRequired();
            entity.Property(u => u.DisplayName).HasMaxLength(100).IsRequired();
            entity.Property(u => u.PasswordHash).HasMaxLength(500);
            entity.Property(u => u.WalletAddress).HasMaxLength(42);
            entity.Property(u => u.Role).HasMaxLength(20).IsRequired();
        });

        modelBuilder.Entity<Product>(entity =>
        {
            entity.Property(p => p.Title).HasMaxLength(150).IsRequired();
            entity.Property(p => p.Description).IsRequired();
            entity.Property(p => p.PriceUsd).HasColumnType("numeric(10,2)");
            entity.Property(p => p.MainImageUrl).IsRequired();

            entity.HasOne(p => p.Category)
                  .WithMany(c => c.Products)
                  .HasForeignKey(p => p.CategoryId)
                  .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(p => p.Seller)
                  .WithMany(u => u.Products)
                  .HasForeignKey(p => p.SellerId)
                  .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ProductImage>(entity =>
        {
            entity.Property(i => i.ImageUrl).IsRequired();

            entity.HasOne(i => i.Product)
                  .WithMany(p => p.GalleryImages)
                  .HasForeignKey(i => i.ProductId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Order>(entity =>
        {
            entity.Property(o => o.TotalUsd).HasColumnType("numeric(10,2)");
            entity.Property(o => o.Status).HasMaxLength(30).IsRequired();
            entity.Property(o => o.PaymentMethod).HasMaxLength(30).IsRequired();
            entity.Property(o => o.CryptoCurrency).HasMaxLength(10);
            entity.Property(o => o.CryptoTxHash).HasMaxLength(66);
            entity.Property(o => o.ShippingAddress).IsRequired();

            entity.HasOne(o => o.Buyer)
                  .WithMany(u => u.Orders)
                  .HasForeignKey(o => o.BuyerId)
                  .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<OrderItem>(entity =>
        {
            entity.Property(oi => oi.UnitPriceUsd).HasColumnType("numeric(10,2)");

            entity.HasOne(oi => oi.Order)
                  .WithMany(o => o.OrderItems)
                  .HasForeignKey(oi => oi.OrderId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(oi => oi.Product)
                  .WithMany(p => p.OrderItems)
                  .HasForeignKey(oi => oi.ProductId)
                  .OnDelete(DeleteBehavior.Restrict);
        });
    }
}