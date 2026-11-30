using Api.Scenarios;

var builder = WebApplication.CreateBuilder(args);

// Carpeta de datos del prototipo (ignorada por git). Configurable con Storage:ScenariosPath.
var scenariosPath = builder.Configuration["Storage:ScenariosPath"]
    ?? Path.Combine(builder.Environment.ContentRootPath, "data", "scenarios");
builder.Services.AddSingleton<IScenarioStore>(_ => new FileScenarioStore(scenariosPath));

var app = builder.Build();

app.MapGet("/api/health", () => Results.Ok(new { status = "ok" }));
ScenarioEndpoints.Map(app);

app.Run();

// Necesario para que los tests de integración puedan levantar la aplicación.
public partial class Program;
