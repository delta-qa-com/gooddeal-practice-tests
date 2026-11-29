using OpenQA.Selenium;
using OpenQA.Selenium.Chrome;

// One Chrome at a time: these tests run against a live demo store, keep the load light.
[assembly: Xunit.v3.Parallelization(Mode = Xunit.Sdk.ParallelMode.None)]

namespace GoodDeal;

/// <summary>The browser of the tests: the installed Google Chrome, driven by ChromeDriver.</summary>
public static class Browser
{
    /// <summary>The store under test; set PLAYGROUND_URL to point elsewhere.</summary>
    public static readonly string StoreUrl = WithTrailingSlash(
        Environment.GetEnvironmentVariable("PLAYGROUND_URL") is { Length: > 0 } url ? url : "https://delta-qa.com/playground/");

    /// <summary>A new Chrome, headless unless HEADED=1, on a laptop-sized window. Selenium Manager finds ChromeDriver.</summary>
    public static IWebDriver Chrome()
    {
        var options = new ChromeOptions();
        options.AddArguments("--window-size=1280,800", "--force-device-scale-factor=1");
        if (Environment.GetEnvironmentVariable("HEADED") != "1")
        {
            options.AddArgument("--headless=new");
        }
        return new ChromeDriver(options);
    }

    private static string WithTrailingSlash(string url) => url.EndsWith('/') ? url : url + "/";
}
