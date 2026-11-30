namespace Triggers;

/// <summary>Explica un trigger en lenguaje natural, para el editor ("Explicable").</summary>
public static class TriggerDescriber
{
    public static string Describe(TriggerDef trigger)
    {
        var when = $"Cuando cambie la ocupación de la zona «{trigger.Event.Zone}»";
        var cond = $"se cumpla {DescribeCondition(trigger.Condition)}";
        var acts = string.Join(" y ", trigger.Actions.Select(a => $"cambia {a.Target} a «{a.State}»"));
        var mode = trigger.Mode switch
        {
            TriggerMode.Once => ", una sola vez",
            TriggerMode.WhileTrue => ", mientras siga cumpliéndose",
            TriggerMode.Toggle => ", alternando cada vez que empiece a cumplirse",
            _ => "",
        };
        return $"{when} y {cond}, {acts}{mode}.";
    }

    private static string DescribeCondition(Condition c) => c switch
    {
        AnyCondition any => string.Join(" o ", any.Items.Select(DescribeCondition)),
        AllCondition all => string.Join(" y ", all.Items.Select(DescribeCondition)),
        NotCondition not => $"que no se cumpla {DescribeCondition(not.Item)}",
        OccupantCondition { Kind: "player", Tag: null } => "un jugador",
        OccupantCondition { Kind: "object", Tag: null } => "un objeto",
        OccupantCondition { Kind: "object", Tag: var tag } => $"un objeto {tag}",
        OccupantCondition occ => $"un {occ.Kind} {occ.Tag}",
        _ => "una condición",
    };
}
