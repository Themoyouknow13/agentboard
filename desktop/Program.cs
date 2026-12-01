using System.Diagnostics;
using System.Reflection;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace AgentBoard.Desktop;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        ApplicationConfiguration.Initialize();
        Application.Run(new MainForm());
    }
}

internal sealed class MainForm : Form
{
    private const string AppOrigin = "https://agentboard.app";
    private const int DwmwaUseImmersiveDarkMode = 20;

    private readonly WebView2 _webView;
    private readonly Dictionary<string, string> _resourceLookup;

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(
        IntPtr hwnd,
        int attr,
        ref int attrValue,
        int attrSize);

    public MainForm()
    {
        Text = "AgentBoard — AI Agent Flowchart Whiteboard";
        Width = 1360;
        Height = 860;
        MinimumSize = new Size(920, 620);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(11, 13, 19);

        try
        {
            var exeIcon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            if (exeIcon != null)
            {
                Icon = exeIcon;
            }
        }
        catch
        {
            // Safe fallback if icon extraction fails
        }

        _resourceLookup = BuildEmbeddedResourceLookup();

        _webView = new WebView2
        {
            Dock = DockStyle.Fill,
            DefaultBackgroundColor = Color.FromArgb(11, 13, 19),
        };
        Controls.Add(_webView);

        Load += async (_, _) => await InitializeWebViewAsync();
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        try
        {
            int useDark = 1;
            _ = DwmSetWindowAttribute(Handle, DwmwaUseImmersiveDarkMode, ref useDark, sizeof(int));
        }
        catch
        {
            // Ignore on older Windows builds
        }
    }

    private async Task InitializeWebViewAsync()
    {
        try
        {
            var userDataDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "AgentBoard",
                "WebView2Data");
            Directory.CreateDirectory(userDataDir);

            var env = await CoreWebView2Environment.CreateAsync(null, userDataDir);
            await _webView.EnsureCoreWebView2Async(env);

            var core = _webView.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.AreDevToolsEnabled = true;

            core.AddWebResourceRequestedFilter($"{AppOrigin}/*", CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += OnWebResourceRequested;
            core.NewWindowRequested += OnNewWindowRequested;

            core.Navigate($"{AppOrigin}/index.html");
        }
        catch (WebView2RuntimeNotFoundException)
        {
            MessageBox.Show(
                "Microsoft Edge WebView2 Runtime is required to run AgentBoard.\n\n" +
                "Please install it from:\nhttps://developer.microsoft.com/en-us/microsoft-edge/webview2/",
                "AgentBoard — Runtime Missing",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
            Close();
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                $"Failed to initialize AgentBoard:\n{ex.Message}",
                "AgentBoard — Startup Error",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
            Close();
        }
    }

    private void OnWebResourceRequested(object? sender, CoreWebView2WebResourceRequestedEventArgs e)
    {
        if (!Uri.TryCreate(e.Request.Uri, UriKind.Absolute, out var uri))
        {
            return;
        }

        if (!uri.GetLeftPart(UriPartial.Authority).Equals(AppOrigin, StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var path = uri.AbsolutePath.TrimStart('/');
        if (string.IsNullOrEmpty(path))
        {
            path = "index.html";
        }

        var key = $"wwwroot/{path}";
        if (!_resourceLookup.TryGetValue(key, out var manifestName))
        {
            // SPA fallback to index.html if path has no extension
            if (!Path.HasExtension(path) && _resourceLookup.TryGetValue("wwwroot/index.html", out var fallback))
            {
                manifestName = fallback;
                path = "index.html";
            }
            else
            {
                e.Response = _webView.CoreWebView2.Environment.CreateWebResourceResponse(
                    null, 404, "Not Found", "Content-Type: text/plain");
                return;
            }
        }

        var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(manifestName);
        if (stream == null)
        {
            return;
        }

        var mime = GetMimeType(path);
        e.Response = _webView.CoreWebView2.Environment.CreateWebResourceResponse(
            stream,
            200,
            "OK",
            $"Content-Type: {mime}");
    }

    private static void OnNewWindowRequested(object? sender, CoreWebView2NewWindowRequestedEventArgs e)
    {
        if (Uri.TryCreate(e.Uri, UriKind.Absolute, out var uri) &&
            (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps) &&
            !e.Uri.StartsWith(AppOrigin, StringComparison.OrdinalIgnoreCase))
        {
            e.Handled = true;
            Process.Start(new ProcessStartInfo(e.Uri) { UseShellExecute = true });
        }
    }

    private static Dictionary<string, string> BuildEmbeddedResourceLookup()
    {
        var map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        var asm = Assembly.GetExecutingAssembly();
        foreach (var name in asm.GetManifestResourceNames())
        {
            var normalized = name.Replace('\\', '/');
            map[normalized] = name;
        }
        return map;
    }

    private static string GetMimeType(string path)
    {
        return Path.GetExtension(path).ToLowerInvariant() switch
        {
            ".html" => "text/html; charset=utf-8",
            ".js" or ".mjs" => "application/javascript; charset=utf-8",
            ".css" => "text/css; charset=utf-8",
            ".svg" => "image/svg+xml",
            ".png" => "image/png",
            ".ico" => "image/x-icon",
            ".json" => "application/json; charset=utf-8",
            ".woff2" => "font/woff2",
            _ => "application/octet-stream",
        };
    }
}
