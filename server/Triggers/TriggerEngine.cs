namespace Triggers;

/// <summary>
/// Estado vivo de una partida relevante para los triggers: estados de objetos, ocupantes por zona
/// y la memoria de cada trigger (si ya disparó, si está activo, cuál era su condición antes).
/// </summary>
public sealed class GameState
{
    public Dictionary<string, string?> ObjectStates { get; } = new(StringComparer.Ordinal);
    public Dictionary<string, IReadOnlyList<Occupant>> Occupants { get; } = new(StringComparer.Ordinal);

    internal HashSet<string> Fired { get; } = new(StringComparer.Ordinal);
    internal Dictionary<string, Dictionary<string, string?>> Active { get; } = new(StringComparer.Ordinal);
    internal Dictionary<string, bool> LastCondition { get; } = new(StringComparer.Ordinal);
}

/// <summary>
/// Motor de triggers: determinista y aislado. No conoce la red ni la base de datos:
/// recibe un evento y el estado, y devuelve los cambios de estado producidos.
/// Los triggers se evalúan siempre en el orden en que se registraron.
/// </summary>
public sealed class TriggerEngine
{
    private readonly IReadOnlyList<TriggerDef> _triggers;

    public TriggerEngine(IEnumerable<TriggerDef> triggers)
    {
        _triggers = triggers.ToList();
        var ids = _triggers.Select(t => t.Id).ToList();
        if (ids.Distinct(StringComparer.Ordinal).Count() != ids.Count)
            throw new ArgumentException("Hay identificadores de trigger repetidos");
    }

    public IReadOnlyList<TriggerDef> Triggers => _triggers;

    /// <summary>
    /// Procesa un cambio de ocupación en una zona. Actualiza el estado de la zona y evalúa
    /// todos los triggers que escuchan esa zona. Devuelve los cambios de estado de objetos.
    /// </summary>
    public IReadOnlyList<StateChange> OnOccupancyChanged(GameState state, string zone, IReadOnlyList<Occupant> occupants)
    {
        state.Occupants[zone] = occupants;
        var changes = new List<StateChange>();

        foreach (var trigger in _triggers)
        {
            if (trigger.Event.Type != "occupancyChanged" || trigger.Event.Zone != zone) continue;

            var holds = Evaluate(trigger.Condition, occupants);
            var hadLast = state.LastCondition.TryGetValue(trigger.Id, out var last) && last;
            state.LastCondition[trigger.Id] = holds;

            switch (trigger.Mode)
            {
                case TriggerMode.Once:
                    if (holds && !state.Fired.Contains(trigger.Id))
                    {
                        state.Fired.Add(trigger.Id);
                        changes.AddRange(Apply(trigger, state));
                    }
                    break;

                case TriggerMode.WhileTrue:
                    if (holds && !state.Active.ContainsKey(trigger.Id))
                        changes.AddRange(Apply(trigger, state));
                    else if (!holds && state.Active.ContainsKey(trigger.Id))
                        changes.AddRange(Revert(trigger, state));
                    break;

                case TriggerMode.Toggle:
                    if (holds && !hadLast)
                    {
                        changes.AddRange(
                            state.Active.ContainsKey(trigger.Id)
                                ? Revert(trigger, state)
                                : Apply(trigger, state));
                    }
                    break;
            }
        }

        return changes;
    }

    /// <summary>Guarda el estado anterior de cada objeto afectado y aplica las acciones.</summary>
    private static List<StateChange> Apply(TriggerDef trigger, GameState state)
    {
        var snapshot = new Dictionary<string, string?>(StringComparer.Ordinal);
        var changes = new List<StateChange>();
        foreach (var action in trigger.Actions)
        {
            state.ObjectStates.TryGetValue(action.Target, out var from);
            if (!snapshot.ContainsKey(action.Target)) snapshot[action.Target] = from;
            state.ObjectStates[action.Target] = action.State;
            changes.Add(new StateChange(trigger.Id, action.Target, from, action.State));
        }
        state.Active[trigger.Id] = snapshot;
        return changes;
    }

    /// <summary>Restaura los estados guardados al dejar de cumplirse la condición.</summary>
    private static List<StateChange> Revert(TriggerDef trigger, GameState state)
    {
        var changes = new List<StateChange>();
        var snapshot = state.Active[trigger.Id];
        state.Active.Remove(trigger.Id);
        foreach (var (objectId, previous) in snapshot)
        {
            state.ObjectStates.TryGetValue(objectId, out var current);
            state.ObjectStates[objectId] = previous;
            changes.Add(new StateChange(trigger.Id, objectId, current, previous));
        }
        return changes;
    }

    public static bool Evaluate(Condition condition, IReadOnlyList<Occupant> occupants) => condition switch
    {
        AnyCondition any => any.Items.Any(c => Evaluate(c, occupants)),
        AllCondition all => all.Items.All(c => Evaluate(c, occupants)),
        NotCondition not => !Evaluate(not.Item, occupants),
        OccupantCondition occ => occupants.Any(o =>
            o.Kind == occ.Kind && (occ.Tag is null || o.Tags.Contains(occ.Tag))),
        _ => throw new InvalidOperationException($"Condición desconocida: {condition.GetType().Name}"),
    };
}
