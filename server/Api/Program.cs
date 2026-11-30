var builder = WebApplication.CreateBuilder(args);

var app = builder.Build();

app.MapGet("/api/health", () => Results.Ok(new { status = "ok" }));

app.Run();

// Necesario para que los tests de integración puedan levantar la aplicación.
public partial class Program;
