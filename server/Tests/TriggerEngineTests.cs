using Triggers;

namespace Tests;

public class TriggerEngineTests
{
    /// <summary>El ejemplo de la puerta tal como aparece en el funcional.</summary>
    private const string DoorJson = """
    {
      "id": "placa-puerta-norte",
      "event": { "type": "occupancyChanged", "zone": "placa-1" },
      "condition": { "any": [
        { "occupant": { "kind": "player" } },
        { "occupant": { "kind": "object", "tag": "pesado" } }
      ]},
      "actions": [ { "type": "setState", "target": "puerta-norte", "state": "abierta" } ],
      "mode": "MODE"
    }
    """;

    private static readonly Occupant Jugador = new("player", "ana", []);
    private static readonly Occupant Pesado = new("object", "bloque-1", ["pesado"]);
    private static readonly Occupant Ligero = new("object", "caja", ["ligera"]);

    private static TriggerDef Door(string mode) =>
        TriggerJson.Parse(DoorJson.Replace("MODE", mode));

    private static GameState StateWithDoor(string initial = "cerrada")
    {
        var s = new GameState();
        s.ObjectStates["puerta-norte"] = initial;
        return s;
    }

    private static string? Door(GameState s) => s.ObjectStates["puerta-norte"];

    [Fact]
    public void El_json_del_funcional_se_lee_con_su_estructura()
    {
        var t = TriggerJson.Parse(DoorJson.Replace("MODE", "whileTrue"));

        Assert.Equal("placa-puerta-norte", t.Id);
        Assert.Equal("placa-1", t.Event.Zone);
        Assert.IsType<AnyCondition>(t.Condition);
        Assert.Equal(TriggerMode.WhileTrue, t.Mode);
        Assert.Equal("puerta-norte", t.Actions[0].Target);
    }

    [Fact]
    public void Modo_once_deja_la_puerta_abierta_aunque_la_placa_se_vacie()
    {
        var engine = new TriggerEngine([Door("once")]);
        var s = StateWithDoor();

        engine.OnOccupancyChanged(s, "placa-1", [Jugador]);
        engine.OnOccupancyChanged(s, "placa-1", []);

        Assert.Equal("abierta", Door(s));
    }

    [Fact]
    public void Modo_whileTrue_cierra_la_puerta_al_vaciarse_la_casilla()
    {
        var engine = new TriggerEngine([Door("whileTrue")]);
        var s = StateWithDoor();

        engine.OnOccupancyChanged(s, "placa-1", [Jugador]);
        Assert.Equal("abierta", Door(s));

        var changes = engine.OnOccupancyChanged(s, "placa-1", []);
        Assert.Equal("cerrada", Door(s));
        Assert.Contains(changes, c => c.ObjectId == "puerta-norte" && c.To == "cerrada");
    }

    [Fact]
    public void Un_objeto_pesado_tambien_abre_la_puerta()
    {
        var engine = new TriggerEngine([Door("whileTrue")]);
        var s = StateWithDoor();

        engine.OnOccupancyChanged(s, "placa-1", [Pesado]);

        Assert.Equal("abierta", Door(s));
    }

    [Fact]
    public void Un_objeto_sin_la_etiqueta_no_abre_la_puerta()
    {
        var engine = new TriggerEngine([Door("whileTrue")]);
        var s = StateWithDoor();

        engine.OnOccupancyChanged(s, "placa-1", [Ligero]);

        Assert.Equal("cerrada", Door(s));
    }

    [Fact]
    public void Ocupantes_de_otra_zona_no_disparan_el_trigger()
    {
        var engine = new TriggerEngine([Door("whileTrue")]);
        var s = StateWithDoor();

        engine.OnOccupancyChanged(s, "placa-2", [Jugador]);

        Assert.Equal("cerrada", Door(s));
    }

    [Fact]
    public void Modo_toggle_alterna_en_cada_flanco_de_subida()
    {
        var engine = new TriggerEngine([Door("toggle")]);
        var s = StateWithDoor();

        engine.OnOccupancyChanged(s, "placa-1", [Jugador]);
        Assert.Equal("abierta", Door(s));

        engine.OnOccupancyChanged(s, "placa-1", []);
        Assert.Equal("abierta", Door(s));

        engine.OnOccupancyChanged(s, "placa-1", [Jugador]);
        Assert.Equal("cerrada", Door(s));
    }

    [Fact]
    public void La_misma_secuencia_produce_el_mismo_resultado()
    {
        Occupant[][] secuencia = [[Jugador], [], [Pesado], [Ligero], [Jugador, Pesado], []];

        string Run()
        {
            var engine = new TriggerEngine([Door("whileTrue")]);
            var s = StateWithDoor();
            var log = new List<string>();
            foreach (var occ in secuencia)
            {
                var changes = engine.OnOccupancyChanged(s, "placa-1", occ);
                log.Add(string.Join(",", changes.Select(c => $"{c.ObjectId}:{c.From}->{c.To}")));
            }
            return string.Join("|", log);
        }

        Assert.Equal(Run(), Run());
    }

    [Fact]
    public void Un_trigger_con_condicion_no_y_todas_las_partes()
    {
        var t = TriggerJson.Parse("""
        {
          "id": "x", "event": { "type": "occupancyChanged", "zone": "z" },
          "condition": { "all": [
            { "occupant": { "kind": "player" } },
            { "not": { "occupant": { "kind": "object", "tag": "pesado" } } }
          ]},
          "actions": [ { "type": "setState", "target": "o", "state": "on" } ],
          "mode": "whileTrue"
        }
        """);
        var engine = new TriggerEngine([t]);
        var s = new GameState();

        engine.OnOccupancyChanged(s, "z", [Jugador, Pesado]);
        Assert.Null(s.ObjectStates.GetValueOrDefault("o"));

        engine.OnOccupancyChanged(s, "z", [Jugador, Ligero]);
        Assert.Equal("on", s.ObjectStates["o"]);
    }

    [Fact]
    public void Dos_triggers_se_evaluan_en_el_orden_de_registro()
    {
        var first = TriggerJson.Parse(DoorJson.Replace("MODE", "once").Replace("placa-puerta-norte", "a"));
        var second = TriggerJson.Parse("""
        {
          "id": "b", "event": { "type": "occupancyChanged", "zone": "placa-1" },
          "condition": { "occupant": { "kind": "player" } },
          "actions": [ { "type": "setState", "target": "puerta-norte", "state": "bloqueada" } ],
          "mode": "once"
        }
        """);
        var engine = new TriggerEngine([first, second]);
        var s = StateWithDoor();

        engine.OnOccupancyChanged(s, "placa-1", [Jugador]);

        Assert.Equal("bloqueada", Door(s));
    }

    [Fact]
    public void Ids_de_trigger_repetidos_se_rechazan()
    {
        Assert.Throws<ArgumentException>(() => new TriggerEngine([Door("once"), Door("once")]));
    }

    [Fact]
    public void Un_modo_desconocido_se_rechaza_al_leer()
    {
        Assert.Throws<FormatException>(() => TriggerJson.Parse(DoorJson.Replace("MODE", "retardo")));
    }

    [Fact]
    public void La_explicacion_nombra_zona_objeto_y_modo()
    {
        var text = TriggerDescriber.Describe(Door("whileTrue"));

        Assert.Contains("«placa-1»", text);
        Assert.Contains("puerta-norte", text);
        Assert.Contains("«abierta»", text);
        Assert.Contains("mientras siga cumpliéndose", text);
        Assert.Contains("un jugador o un objeto pesado", text);
    }
}
