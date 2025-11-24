using System.ComponentModel.DataAnnotations;

namespace PrismestServer.DTOs;

// Authentication DTOs
public record LoginRequest(
    [Required(ErrorMessage = "Nome de usuário é obrigatório")]
    string Username,
    
    [Required(ErrorMessage = "Senha é obrigatória")]
    string Password
);

public record LoginResponse
{
    public string Token { get; init; } = string.Empty;
    public string Username { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string? FullName { get; init; }
    public List<string> Roles { get; init; } = [];
}

public record RegisterRequest
{
    [Required(ErrorMessage = "Nome de usuário é obrigatório")]
    [StringLength(50, MinimumLength = 3, ErrorMessage = "Nome de usuário deve ter entre 3 e 50 caracteres")]
    public string Username { get; init; } = string.Empty;

    [Required(ErrorMessage = "Email é obrigatório")]
    [EmailAddress(ErrorMessage = "Email inválido")]
    public string Email { get; init; } = string.Empty;

    [Required(ErrorMessage = "Senha é obrigatória")]
    [StringLength(100, MinimumLength = 8, ErrorMessage = "Senha deve ter no mínimo 8 caracteres")]
    public string Password { get; init; } = string.Empty;

    [StringLength(100, ErrorMessage = "Nome completo deve ter no máximo 100 caracteres")]
    public string? FullName { get; init; }
}

// User Management DTOs
public record UserDto
{
    public string Id { get; init; } = string.Empty;
    public string Username { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string? FullName { get; init; }
    public bool IsActive { get; init; }
    public DateTime CreatedAt { get; init; }
    public DateTime? LastLoginAt { get; init; }
    public List<string> Roles { get; init; } = [];
}

public record CreateUserRequest
{
    [Required(ErrorMessage = "Nome de usuário é obrigatório")]
    [StringLength(50, MinimumLength = 3, ErrorMessage = "Nome de usuário deve ter entre 3 e 50 caracteres")]
    public string Username { get; init; } = string.Empty;

    [Required(ErrorMessage = "Email é obrigatório")]
    [EmailAddress(ErrorMessage = "Email inválido")]
    public string Email { get; init; } = string.Empty;

    [Required(ErrorMessage = "Senha é obrigatória")]
    [StringLength(100, MinimumLength = 8, ErrorMessage = "Senha deve ter no mínimo 8 caracteres")]
    public string Password { get; init; } = string.Empty;

    [StringLength(100, ErrorMessage = "Nome completo deve ter no máximo 100 caracteres")]
    public string? FullName { get; init; }

    public List<string> Roles { get; init; } = [];
}

public record UpdateUserRequest
{
    [Required(ErrorMessage = "Email é obrigatório")]
    [EmailAddress(ErrorMessage = "Email inválido")]
    public string Email { get; init; } = string.Empty;

    [StringLength(100, ErrorMessage = "Nome completo deve ter no máximo 100 caracteres")]
    public string? FullName { get; init; }

    public bool IsActive { get; init; } = true;
    
    public List<string> Roles { get; init; } = [];
}

public record ChangePasswordRequest
{
    [Required(ErrorMessage = "Senha atual é obrigatória")]
    public string CurrentPassword { get; init; } = string.Empty;

    [Required(ErrorMessage = "Nova senha é obrigatória")]
    [StringLength(100, MinimumLength = 8, ErrorMessage = "Senha deve ter no mínimo 8 caracteres")]
    public string NewPassword { get; init; } = string.Empty;
}
