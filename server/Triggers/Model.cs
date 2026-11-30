namespace Triggers;

/// <summary>Modo de un trigger: decide cuánto dura su efecto.</summary>
public enum TriggerMode
{
    /// <summary>Se dispara la primera vez que la condición se cumple; el efecto no se revierte.</summary>
    Once,
    /// <summary>Mientras la condición se cumple; al dejar de cumplirse revierte los estados cambiados.</summary>
    WhileTrue,
    /// <summary>Cada vez que la condición pasa de falsa a verdadera alterna el efecto.</summary>
    Toggle,
}

/// <summary>Quién ocupa una casilla o zona. Kind es "player" u "object".</summary>
public sealed record Occupant(string Kind, string Id, IReadOnlyCollection<string> Tags);

/// <summary>Condición booleana sobre los ocupantes de una zona.</summary>
public abstract record Condition;

public sealed record AnyCondition(IReadOnlyList<Condition> Items) : Condition;

public sealed record AllCondition(IReadOnlyList<Condition> Items) : Condition;

public sealed record NotCondition(Condition Item) : Condition;

/// <summary>Se cumple si hay al menos un ocupante del tipo indicado (y con la etiqueta, si se pide).</summary>
public sealed record OccupantCondition(string Kind, string? Tag) : Condition;

/// <summary>Evento que activa un trigger. Por ahora solo "occupancyChanged" sobre una zona.</summary>
public sealed record TriggerEvent(string Type, string Zone);

/// <summary>Acción: cambia el estado de un objeto del escenario.</summary>
public sealed record SetStateAction(string Target, string State);

/// <summary>Regla de datos: evento + condición + acciones + modo.</summary>
public sealed record TriggerDef(
    string Id,
    TriggerEvent Event,
    Condition Condition,
    IReadOnlyList<SetStateAction> Actions,
    TriggerMode Mode);

/// <summary>Cambio de estado de un objeto producido por un trigger, para difundirlo a los clientes.</summary>
public sealed record StateChange(string TriggerId, string ObjectId, string? From, string? To);
