using Microsoft.AspNetCore.Mvc;

namespace ShopApi.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ProductsController : ControllerBase
{
    public record ProductDto(int Id, string Name, decimal Price);

    [HttpGet]
    public ActionResult<IEnumerable<ProductDto>> GetProducts()
    {
        var sampleProducts = new[]
        {
            new ProductDto(1, "Mechanical Keyboard", 79.99m),
            new ProductDto(2, "Wireless Mouse", 39.99m)
        };

        return Ok(sampleProducts);
    }
}
