using System.Text.Json;

namespace Triggers;

/// <summary>Lectura de triggers desde el formato JSON del funcional.</summary>
public static class TriggerJson
{
    public static TriggerDef Parse(string json)
    {
        using var doc = JsonDocument.Parse(json);
        return ParseTrigger(doc.RootElement);
    }

    public static IReadOnlyList<TriggerDef> ParseMany(string json)
    {
        using var doc = JsonDocument.Parse(json);
        return doc.RootElement.EnumerateArray().Select(ParseTrigger).ToList();
    }

    private static TriggerDef ParseTrigger(JsonElement el)
    {
        var id = Required(el, "id").GetString() ?? throw new FormatException("id vacío");

        var ev = Required(el, "event");
        var trigger = new TriggerEvent(
            Required(ev, "type").GetString() ?? throw new FormatException("type vacío"),
            Required(ev, "zone").GetString() ?? throw new FormatException("zone vacía"));

        var condition = ParseCondition(Required(el, "condition"));

        var actions = Required(el, "actions").EnumerateArray()
            .Select(a =>
            {
                var type = Required(a, "type").GetString();
                if (type != "setState") throw new FormatException($"Acción no soportada: {type}");
                return new SetStateAction(
                    Required(a, "target").GetString() ?? throw new FormatException("target vacío"),
                    Required(a, "state").GetString() ?? throw new FormatException("state vacío"));
            })
            .ToList();

        var mode = Required(el, "mode").GetString() switch
        {
            "once" => TriggerMode.Once,
            "whileTrue" => TriggerMode.WhileTrue,
            "toggle" => TriggerMode.Toggle,
            var other => throw new FormatException($"Modo no soportado: {other}"),
        };

        return new TriggerDef(id, trigger, condition, actions, mode);
    }

    private static Condition ParseCondition(JsonElement el)
    {
        if (el.TryGetProperty("any", out var any))
            return new AnyCondition(any.EnumerateArray().Select(ParseCondition).ToList());
        if (el.TryGetProperty("all", out var all))
            return new AllCondition(all.EnumerateArray().Select(ParseCondition).ToList());
        if (el.TryGetProperty("not", out var not))
            return new NotCondition(ParseCondition(not));
        if (el.TryGetProperty("occupant", out var occ))
        {
            var kind = Required(occ, "kind").GetString() ?? throw new FormatException("kind vacío");
            var tag = occ.TryGetProperty("tag", out var t) ? t.GetString() : null;
            return new OccupantCondition(kind, tag);
        }
        throw new FormatException("Condición no reconocida");
    }

    private static JsonElement Required(JsonElement el, string name) =>
        el.TryGetProperty(name, out var v) ? v : throw new FormatException($"Falta el campo '{name}'");
}
