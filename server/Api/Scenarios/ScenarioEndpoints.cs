using System.Text.Json;

namespace Api.Scenarios;

public static class ScenarioEndpoints
{
    /// <summary>Formato de documento soportado. Debe coincidir con SCENARIO_FORMAT_VERSION del cliente.</summary>
    public const int SupportedFormat = 1;

    public static void Map(WebApplication app)
    {
        var group = app.MapGroup("/api/scenarios");

        group.MapGet("/", (IScenarioStore store) => Results.Ok(store.List()));

        group.MapGet("/{id}", (string id, IScenarioStore store) =>
        {
            var json = store.Read(id);
            return json is null ? Results.NotFound() : Results.Content(json, "application/json");
        });

        group.MapPut("/{id}", async (string id, HttpRequest request, IScenarioStore store) =>
        {
            if (!FileScenarioStore.IsValidId(id)) return Results.BadRequest("Identificador no válido");

            using var doc = await JsonDocument.ParseAsync(request.Body);
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object) return Results.BadRequest("Se esperaba un objeto JSON");
            if (!root.TryGetProperty("format", out var format) || format.ValueKind != JsonValueKind.Number
                || format.GetInt32() != SupportedFormat)
            {
                return Results.BadRequest("Versión de formato no soportada");
            }
            if (!root.TryGetProperty("id", out var docId) || docId.GetString() != id)
            {
                return Results.BadRequest("El id del documento no coincide con la ruta");
            }

            store.Write(id, root.GetRawText());
            return Results.NoContent();
        });
    }
}
