using System.ComponentModel.DataAnnotations;

namespace SimpleOnlineShop.Api.Models;

public record RegisterRequest(
    [Required, MaxLength(100)] string DisplayName,
    [Required, EmailAddress, MaxLength(255)] string Email,
    [Required, MinLength(6), MaxLength(100)] string Password
);

public record LoginRequest(
    [Required, EmailAddress] string Email,
    [Required] string Password
);

public record AuthResponse(
    string Token,
    Guid UserId,
    string DisplayName,
    string Email,
    string Role
);