using System.Text.Json;
using Microsoft.Extensions.Options;
using ProjectAnalyser.Api.Models;
using ProjectAnalyser.Api.Services;
using Xunit;

namespace ProjectAnalyser.Api.Tests.Services;

public sealed class SampleRequestTests
{
    public sealed record Sample(string Name, string Request, string[] Confirmed, string[] Unclear, string[] Absent);

    private static readonly JsonSerializerOptions Json = new() { PropertyNameCaseInsensitive = true };

    [Fact]
    public void Analyze_MatchesEveryLabelledSample()
    {
        var root = FindRepositoryRoot();
        var samples = JsonSerializer.Deserialize<Sample[]>(
            File.ReadAllText(Path.Combine(root, "samples", "requests.json")), Json)!;
        var settings = JsonDocument.Parse(
            File.ReadAllText(Path.Combine(root, "backend", "appsettings.json")));
        var options = settings.RootElement.GetProperty("Analysis")
            .Deserialize<RequestAnalysisOptions>(Json)!;
        var service = new RequestAnalysisService(Options.Create(options), new EvidenceVerificationService());

        foreach (var sample in samples)
        {
            var found = service.Analyze(sample.Request).AnalysisPoints
                .Where(point => point.Status != AnalysisStatus.Missing)
                .ToArray();

            Assert.All(found, point => Assert.Contains(point.EvidenceQuote!, sample.Request, StringComparison.Ordinal));
            foreach (var item in sample.Confirmed)
            {
                Assert.Contains(found, point => point.Description == item && point.Status == AnalysisStatus.Confirmed);
            }

            foreach (var item in sample.Unclear)
            {
                Assert.Contains(found, point => point.Description == item && point.Status == AnalysisStatus.Unclear);
            }

            foreach (var item in sample.Absent)
            {
                Assert.DoesNotContain(found, point => point.Description == item);
            }
        }
    }

    private static string FindRepositoryRoot()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && !Directory.Exists(Path.Combine(directory.FullName, "samples")))
        {
            directory = directory.Parent;
        }

        return directory?.FullName ?? throw new DirectoryNotFoundException("samples folder not found.");
    }
}
