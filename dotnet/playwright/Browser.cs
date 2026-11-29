using Microsoft.Playwright;

// One Chrome at a time: these tests run against a live demo store, keep the load light.
[assembly: Xunit.v3.Parallelization(Mode = Xunit.Sdk.ParallelMode.None)]

namespace GoodDeal;

/// <summary>
/// The browser of the tests: the installed Google Chrome (channel "chrome"), driven by Playwright, shared by
/// the tests of a class. It starts with the first page asked for.
/// </summary>
public sealed class Browser : IAsyncDisposable
{
    /// <summary>The store under test; set PLAYGROUND_URL to point elsewhere.</summary>
    public static readonly string StoreUrl = WithTrailingSlash(
        Environment.GetEnvironmentVariable("PLAYGROUND_URL") is { Length: > 0 } url ? url : "https://delta-qa.com/playground/");

    private IPlaywright? _playwright;
    private IBrowser? _chrome;

    /// <summary>A new page in a fresh context (an empty cart), on a laptop-sized viewport, paths relative to the store.</summary>
    public async Task<IPage> NewPageAsync()
    {
        _playwright ??= await Microsoft.Playwright.Playwright.CreateAsync();
        _chrome ??= await _playwright.Chromium.LaunchAsync(new()
        {
            Channel = "chrome",
            Headless = Environment.GetEnvironmentVariable("HEADED") != "1",
        });
        IBrowserContext context = await _chrome.NewContextAsync(new()
        {
            BaseURL = StoreUrl,
            ViewportSize = new() { Width = 1280, Height = 800 },
            DeviceScaleFactor = 1,
        });
        return await context.NewPageAsync();
    }

    public async ValueTask DisposeAsync()
    {
        if (_chrome is not null)
        {
            await _chrome.CloseAsync();
        }
        _playwright?.Dispose();
    }

    private static string WithTrailingSlash(string url) => url.EndsWith('/') ? url : url + "/";
}
