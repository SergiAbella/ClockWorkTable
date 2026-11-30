using System.Text.RegularExpressions;

namespace Api.Scenarios;

/// <summary>
/// Almacén de escenarios. El prototipo guarda cada escenario como un JSON en disco;
/// cuando PostgreSQL esté configurado se sustituye por una implementación con EF Core
/// detrás de la misma interfaz.
/// </summary>
public interface IScenarioStore
{
    IReadOnlyList<ScenarioSummary> List();
    string? Read(string id);
    void Write(string id, string json);
}

public sealed record ScenarioSummary(string Id, string Name);

public sealed class FileScenarioStore : IScenarioStore
{
    private static readonly Regex ValidId = new(@"^[A-Za-z0-9_-]{1,64}$", RegexOptions.Compiled);
    private readonly string _root;

    public FileScenarioStore(string root)
    {
        _root = root;
        Directory.CreateDirectory(_root);
    }

    public static bool IsValidId(string id) => ValidId.IsMatch(id);

    public IReadOnlyList<ScenarioSummary> List()
    {
        var result = new List<ScenarioSummary>();
        foreach (var file in Directory.EnumerateFiles(_root, "*.json"))
        {
            var id = Path.GetFileNameWithoutExtension(file);
            var json = File.ReadAllText(file);
            var name = System.Text.Json.JsonDocument.Parse(json).RootElement.TryGetProperty("name", out var n)
                ? n.GetString() ?? id
                : id;
            result.Add(new ScenarioSummary(id, name));
        }
        return result.OrderBy(s => s.Id, StringComparer.Ordinal).ToList();
    }

    public string? Read(string id)
    {
        if (!IsValidId(id)) return null;
        var path = Path.Combine(_root, id + ".json");
        return File.Exists(path) ? File.ReadAllText(path) : null;
    }

    public void Write(string id, string json)
    {
        if (!IsValidId(id)) throw new ArgumentException("Identificador no válido", nameof(id));
        File.WriteAllText(Path.Combine(_root, id + ".json"), json);
    }
}
