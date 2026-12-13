package io.github.yeisenk.lux;

import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.io.IOException;
import java.io.InputStream;
import java.util.Map;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LuxWidgetPlugin.class);
        registerPlugin(LuxCastPlugin.class);
        super.onCreate(savedInstanceState);
        // Capacitor sirve el index.html raíz para cualquier ruta sin extensión (/leer/, /santo/…),
        // así que una carga completa (widget, recarga) mostraba Inicio con la URL del lector.
        // Servimos en su lugar el index.html exportado de esa carpeta, si existe.
        bridge.setWebViewClient(new BridgeWebViewClient(bridge) {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return super.shouldInterceptRequest(view, routeIndex(request));
            }
        });
    }

    private WebResourceRequest routeIndex(WebResourceRequest request) {
        Uri url = request.getUrl();
        String path = url.getPath();
        String host = url.getHost();
        if (path == null || path.equals("/") || host == null || !host.equals(bridge.getHost())) return request;
        String last = url.getLastPathSegment();
        if (last != null && last.contains(".")) return request;
        String indexPath = (path.endsWith("/") ? path : path + "/") + "index.html";
        try (InputStream in = getAssets().open("public" + indexPath)) {
            // Existe la página exportada de esa ruta.
        } catch (IOException e) {
            return request;
        }
        final Uri rewritten = url.buildUpon().path(indexPath).build();
        return new WebResourceRequest() {
            @Override public Uri getUrl() { return rewritten; }
            @Override public boolean isForMainFrame() { return request.isForMainFrame(); }
            @Override public boolean isRedirect() { return request.isRedirect(); }
            @Override public boolean hasGesture() { return request.hasGesture(); }
            @Override public String getMethod() { return request.getMethod(); }
            @Override public Map<String, String> getRequestHeaders() { return request.getRequestHeaders(); }
        };
    }
}
