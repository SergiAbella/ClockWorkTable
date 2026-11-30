using System.Net;
using System.Net.Http.Json;
using System.Text;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Tests;

public class ScenarioEndpointsTests : IClassFixture<WebApplicationFactory<Program>>, IDisposable
{
    private readonly WebApplicationFactory<Program> _factory;
    private readonly string _dir;

    public ScenarioEndpointsTests(WebApplicationFactory<Program> factory)
    {
        _dir = Path.Combine(Path.GetTempPath(), "ctt-tests-" + Guid.NewGuid());
        _factory = factory.WithWebHostBuilder(b => b.UseSetting("Storage:ScenariosPath", _dir));
    }

    public void Dispose()
    {
        if (Directory.Exists(_dir)) Directory.Delete(_dir, recursive: true);
    }

    private static string Doc(string id, int format = 1) =>
        $$"""{"format":{{format}},"id":"{{id}}","name":"Cripta","maxSize":null,"layers":[]}""";

    [Fact]
    public async Task Guardar_y_leer_devuelve_el_mismo_documento()
    {
        using var client = _factory.CreateClient();
        var body = Doc("cripta");

        var put = await client.PutAsync("/api/scenarios/cripta",
            new StringContent(body, Encoding.UTF8, "application/json"));
        var get = await client.GetAsync("/api/scenarios/cripta");

        Assert.Equal(HttpStatusCode.NoContent, put.StatusCode);
        Assert.Equal(HttpStatusCode.OK, get.StatusCode);
        Assert.Contains("\"name\":\"Cripta\"", await get.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Escenario_inexistente_devuelve_404()
    {
        using var client = _factory.CreateClient();

        var get = await client.GetAsync("/api/scenarios/no-existe");

        Assert.Equal(HttpStatusCode.NotFound, get.StatusCode);
    }

    [Fact]
    public async Task Formato_no_soportado_se_rechaza()
    {
        using var client = _factory.CreateClient();

        var put = await client.PutAsync("/api/scenarios/x",
            new StringContent(Doc("x", format: 99), Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.BadRequest, put.StatusCode);
    }

    [Fact]
    public async Task Id_del_cuerpo_distinto_de_la_ruta_se_rechaza()
    {
        using var client = _factory.CreateClient();

        var put = await client.PutAsync("/api/scenarios/a",
            new StringContent(Doc("b"), Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.BadRequest, put.StatusCode);
    }

    [Fact]
    public async Task Identificador_con_caracteres_peligrosos_se_rechaza()
    {
        using var client = _factory.CreateClient();

        var put = await client.PutAsync("/api/scenarios/..%2Fetc",
            new StringContent(Doc("../etc"), Encoding.UTF8, "application/json"));

        Assert.True(put.StatusCode is HttpStatusCode.BadRequest or HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Listado_incluye_los_escenarios_guardados()
    {
        using var client = _factory.CreateClient();
        await client.PutAsync("/api/scenarios/lista1",
            new StringContent(Doc("lista1"), Encoding.UTF8, "application/json"));

        var list = await client.GetFromJsonAsync<List<Dictionary<string, string>>>("/api/scenarios");

        Assert.NotNull(list);
        Assert.Contains(list!, e => e["id"] == "lista1" && e["name"] == "Cripta");
    }
}
