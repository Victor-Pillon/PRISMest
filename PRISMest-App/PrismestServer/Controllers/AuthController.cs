using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.Tokens;
using PrismestServer.DTOs;
using PrismestServer.Models;

namespace PrismestServer.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController(
    UserManager<ApplicationUser> userManager,
    SignInManager<ApplicationUser> signInManager,
    IConfiguration configuration,
    ILogger<AuthController> logger) : ControllerBase
{
    /// <summary>
    /// Login de usuário com geração de token JWT
    /// </summary>
    [HttpPost("login")]
    [ProducesResponseType(typeof(LoginResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<LoginResponse>> Login([FromBody] LoginRequest request)
    {
        var user = await userManager.FindByNameAsync(request.Username);
        if (user is null || !user.IsActive)
        {
            logger.LogWarning("Tentativa de login falhou para usuário: {Username}", request.Username);
            return Unauthorized(new { message = "Usuário ou senha inválidos" });
        }

        var result = await signInManager.CheckPasswordSignInAsync(user, request.Password, lockoutOnFailure: true);
        
        if (result.IsLockedOut)
        {
            logger.LogWarning("Usuário bloqueado por múltiplas tentativas: {Username}", request.Username);
            return Unauthorized(new { message = "Usuário bloqueado por múltiplas tentativas de login" });
        }

        if (!result.Succeeded)
        {
            logger.LogWarning("Tentativa de login falhou para usuário: {Username}", request.Username);
            return Unauthorized(new { message = "Usuário ou senha inválidos" });
        }

        // Update last login
        user.LastLoginAt = DateTime.UtcNow;
        await userManager.UpdateAsync(user);

        var token = await GenerateJwtToken(user);
        var roles = await userManager.GetRolesAsync(user);

        logger.LogInformation("Login bem-sucedido para usuário: {Username}", request.Username);

        return Ok(new LoginResponse
        {
            Token = token,
            Username = user.UserName!,
            Email = user.Email!,
            FullName = user.FullName,
            Roles = roles.ToList()
        });
    }

    /// <summary>
    /// Registro de novo usuário
    /// </summary>
    [HttpPost("register")]
    [ProducesResponseType(typeof(LoginResponse), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<LoginResponse>> Register([FromBody] RegisterRequest request)
    {
        var existingUser = await userManager.FindByNameAsync(request.Username);
        if (existingUser is not null)
        {
            return BadRequest(new { message = "Nome de usuário já está em uso" });
        }

        existingUser = await userManager.FindByEmailAsync(request.Email);
        if (existingUser is not null)
        {
            return BadRequest(new { message = "Email já está em uso" });
        }

        var user = new ApplicationUser
        {
            UserName = request.Username,
            Email = request.Email,
            FullName = request.FullName,
            CreatedAt = DateTime.UtcNow,
            IsActive = true
        };

        var result = await userManager.CreateAsync(user, request.Password);
        
        if (!result.Succeeded)
        {
            return BadRequest(new { 
                message = "Falha ao criar usuário",
                errors = result.Errors.Select(e => e.Description)
            });
        }

        // Assign default role
        await userManager.AddToRoleAsync(user, "Operator");

        var token = await GenerateJwtToken(user);
        var roles = await userManager.GetRolesAsync(user);

        logger.LogInformation("Novo usuário registrado: {Username}", request.Username);

        return CreatedAtAction(nameof(Login), new LoginResponse
        {
            Token = token,
            Username = user.UserName,
            Email = user.Email,
            FullName = user.FullName,
            Roles = roles.ToList()
        });
    }

    /// <summary>
    /// Validar token JWT (útil para verificar se o token ainda é válido)
    /// </summary>
    [HttpGet("validate")]
    [Authorize]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public IActionResult ValidateToken()
    {
        return Ok(new { message = "Token válido", username = User.Identity?.Name });
    }

    /// <summary>
    /// Logout (no servidor, apenas para registro)
    /// </summary>
    [HttpPost("logout")]
    [Authorize]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> Logout()
    {
        await signInManager.SignOutAsync();
        logger.LogInformation("Usuário deslogado: {Username}", User.Identity?.Name);
        return Ok(new { message = "Logout realizado com sucesso" });
    }

    private async Task<string> GenerateJwtToken(ApplicationUser user)
    {
        var roles = await userManager.GetRolesAsync(user);
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.Id),
            new(ClaimTypes.Name, user.UserName!),
            new(ClaimTypes.Email, user.Email!),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
            new(JwtRegisteredClaimNames.Sub, user.Id)
        };

        // Add role claims
        claims.AddRange(roles.Select(role => new Claim(ClaimTypes.Role, role)));

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(configuration["Jwt:Key"]!));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var expires = DateTime.UtcNow.AddHours(Convert.ToDouble(configuration["Jwt:ExpireHours"] ?? "8"));

        var token = new JwtSecurityToken(
            issuer: configuration["Jwt:Issuer"],
            audience: configuration["Jwt:Audience"],
            claims: claims,
            expires: expires,
            signingCredentials: credentials
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
