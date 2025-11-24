using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PrismestServer.DTOs;
using PrismestServer.Models;

namespace PrismestServer.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class UsersController(
    UserManager<ApplicationUser> userManager,
    ILogger<UsersController> logger) : ControllerBase
{
    /// <summary>
    /// Obter todos os usuários
    /// </summary>
    [HttpGet]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(IEnumerable<UserDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IEnumerable<UserDto>>> GetAll()
    {
        var users = await userManager.Users.ToListAsync();
        var userDtos = new List<UserDto>();

        foreach (var user in users)
        {
            var roles = await userManager.GetRolesAsync(user);
            userDtos.Add(new UserDto
            {
                Id = user.Id,
                Username = user.UserName!,
                Email = user.Email!,
                FullName = user.FullName,
                IsActive = user.IsActive,
                CreatedAt = user.CreatedAt,
                LastLoginAt = user.LastLoginAt,
                Roles = roles.ToList()
            });
        }

        return Ok(userDtos);
    }

    /// <summary>
    /// Obter usuário por ID
    /// </summary>
    [HttpGet("{id}")]
    [ProducesResponseType(typeof(UserDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<UserDto>> GetById(string id)
    {
        var user = await userManager.FindByIdAsync(id);
        if (user is null)
        {
            return NotFound(new { message = "Usuário não encontrado" });
        }

        // Check if user can access this resource
        var currentUserId = userManager.GetUserId(User);
        var isAdmin = User.IsInRole("Admin");
        
        if (!isAdmin && currentUserId != id)
        {
            return Forbid();
        }

        var roles = await userManager.GetRolesAsync(user);

        return Ok(new UserDto
        {
            Id = user.Id,
            Username = user.UserName!,
            Email = user.Email!,
            FullName = user.FullName,
            IsActive = user.IsActive,
            CreatedAt = user.CreatedAt,
            LastLoginAt = user.LastLoginAt,
            Roles = roles.ToList()
        });
    }

    /// <summary>
    /// Obter perfil do usuário atual
    /// </summary>
    [HttpGet("me")]
    [ProducesResponseType(typeof(UserDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<UserDto>> GetCurrentUser()
    {
        var userId = userManager.GetUserId(User);
        if (userId is null)
        {
            return Unauthorized();
        }

        return await GetById(userId);
    }

    /// <summary>
    /// Criar novo usuário (Admin apenas)
    /// </summary>
    [HttpPost]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(typeof(UserDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<UserDto>> Create([FromBody] CreateUserRequest request)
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

        // Assign roles
        if (request.Roles.Any())
        {
            await userManager.AddToRolesAsync(user, request.Roles);
        }

        var roles = await userManager.GetRolesAsync(user);
        logger.LogInformation("Usuário criado: {Username} por {Admin}", request.Username, User.Identity?.Name);

        return CreatedAtAction(nameof(GetById), new { id = user.Id }, new UserDto
        {
            Id = user.Id,
            Username = user.UserName,
            Email = user.Email,
            FullName = user.FullName,
            IsActive = user.IsActive,
            CreatedAt = user.CreatedAt,
            LastLoginAt = user.LastLoginAt,
            Roles = roles.ToList()
        });
    }

    /// <summary>
    /// Atualizar usuário
    /// </summary>
    [HttpPut("{id}")]
    [ProducesResponseType(typeof(UserDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<UserDto>> Update(string id, [FromBody] UpdateUserRequest request)
    {
        var user = await userManager.FindByIdAsync(id);
        if (user is null)
        {
            return NotFound(new { message = "Usuário não encontrado" });
        }

        // Check permissions
        var currentUserId = userManager.GetUserId(User);
        var isAdmin = User.IsInRole("Admin");
        
        if (!isAdmin && currentUserId != id)
        {
            return Forbid();
        }

        // Update user properties
        user.Email = request.Email;
        user.FullName = request.FullName;
        
        // Only admin can change IsActive status
        if (isAdmin)
        {
            user.IsActive = request.IsActive;
        }

        var result = await userManager.UpdateAsync(user);
        if (!result.Succeeded)
        {
            return BadRequest(new { 
                message = "Falha ao atualizar usuário",
                errors = result.Errors.Select(e => e.Description)
            });
        }

        // Update roles (Admin only)
        if (isAdmin && request.Roles.Any())
        {
            var currentRoles = await userManager.GetRolesAsync(user);
            await userManager.RemoveFromRolesAsync(user, currentRoles);
            await userManager.AddToRolesAsync(user, request.Roles);
        }

        var roles = await userManager.GetRolesAsync(user);
        logger.LogInformation("Usuário atualizado: {Username}", user.UserName);

        return Ok(new UserDto
        {
            Id = user.Id,
            Username = user.UserName!,
            Email = user.Email,
            FullName = user.FullName,
            IsActive = user.IsActive,
            CreatedAt = user.CreatedAt,
            LastLoginAt = user.LastLoginAt,
            Roles = roles.ToList()
        });
    }

    /// <summary>
    /// Deletar usuário (Admin apenas)
    /// </summary>
    [HttpDelete("{id}")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(string id)
    {
        var user = await userManager.FindByIdAsync(id);
        if (user is null)
        {
            return NotFound(new { message = "Usuário não encontrado" });
        }

        // Prevent deleting yourself
        var currentUserId = userManager.GetUserId(User);
        if (currentUserId == id)
        {
            return BadRequest(new { message = "Não é possível deletar seu próprio usuário" });
        }

        var result = await userManager.DeleteAsync(user);
        if (!result.Succeeded)
        {
            return BadRequest(new { 
                message = "Falha ao deletar usuário",
                errors = result.Errors.Select(e => e.Description)
            });
        }

        logger.LogInformation("Usuário deletado: {Username} por {Admin}", user.UserName, User.Identity?.Name);
        return NoContent();
    }

    /// <summary>
    /// Alterar senha do usuário atual
    /// </summary>
    [HttpPost("change-password")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest request)
    {
        var userId = userManager.GetUserId(User);
        var user = await userManager.FindByIdAsync(userId!);
        
        if (user is null)
        {
            return NotFound(new { message = "Usuário não encontrado" });
        }

        var result = await userManager.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword);
        
        if (!result.Succeeded)
        {
            return BadRequest(new { 
                message = "Falha ao alterar senha",
                errors = result.Errors.Select(e => e.Description)
            });
        }

        logger.LogInformation("Senha alterada para usuário: {Username}", user.UserName);
        return Ok(new { message = "Senha alterada com sucesso" });
    }
}
