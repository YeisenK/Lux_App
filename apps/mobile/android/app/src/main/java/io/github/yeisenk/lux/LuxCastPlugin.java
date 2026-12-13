package io.github.yeisenk.lux;

import android.view.ContextThemeWrapper;
import androidx.annotation.NonNull;
import androidx.mediarouter.app.MediaRouteChooserDialog;
import androidx.mediarouter.media.MediaRouteSelector;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.cast.CastDevice;
import com.google.android.gms.cast.framework.CastContext;
import com.google.android.gms.cast.framework.CastSession;
import com.google.android.gms.cast.framework.CastState;
import com.google.android.gms.cast.framework.CastStateListener;
import com.google.android.gms.cast.framework.SessionManager;
import com.google.android.gms.cast.framework.SessionManagerListener;
import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;

/**
 * Chromecast desde la app: emisor nativo de Google Cast (la WebView no tiene Cast).
 * Habla con el mismo receptor que la web (`/cast/`) por el espacio de nombres `NS`, con mensajes JSON.
 *
 * Eventos: «state» {available, connected, device} y «message» {message} (texto JSON del receptor).
 */
@CapacitorPlugin(name = "LuxCast")
public class LuxCastPlugin extends Plugin {
    static final String NS = "urn:x-cast:dev.yeisen.lux";

    private CastContext cast;
    private CastSession session;

    private final CastStateListener stateListener = (int s) -> emitState();

    private final SessionManagerListener<CastSession> sessionListener = new SessionManagerListener<CastSession>() {
        @Override public void onSessionStarted(@NonNull CastSession s, @NonNull String id) { attach(s); }
        @Override public void onSessionResumed(@NonNull CastSession s, boolean wasSuspended) { attach(s); }
        @Override public void onSessionEnded(@NonNull CastSession s, int error) { detach(); }
        @Override public void onSessionSuspended(@NonNull CastSession s, int reason) { emitState(); }
        @Override public void onSessionStarting(@NonNull CastSession s) {}
        @Override public void onSessionStartFailed(@NonNull CastSession s, int error) { emitState(); }
        @Override public void onSessionEnding(@NonNull CastSession s) {}
        @Override public void onSessionResuming(@NonNull CastSession s, @NonNull String id) {}
        @Override public void onSessionResumeFailed(@NonNull CastSession s, int error) { emitState(); }
    };

    private void attach(CastSession s) {
        session = s;
        try {
            s.setMessageReceivedCallbacks(NS, (CastDevice device, String ns, String message) -> {
                JSObject o = new JSObject();
                o.put("message", message);
                notifyListeners("message", o);
            });
        } catch (Exception ignored) {
            // sin canal: el rezo sigue, solo que sin avisos de la tele
        }
        emitState();
    }

    private void detach() {
        if (session != null) {
            try { session.removeMessageReceivedCallbacks(NS); } catch (Exception ignored) {}
        }
        session = null;
        emitState();
    }

    private JSObject state() {
        JSObject o = new JSObject();
        int s = cast == null ? CastState.NO_DEVICES_AVAILABLE : cast.getCastState();
        CastSession cur = cast == null ? null : cast.getSessionManager().getCurrentCastSession();
        boolean connected = s == CastState.CONNECTED && cur != null;
        o.put("supported", cast != null);
        o.put("available", s != CastState.NO_DEVICES_AVAILABLE);
        o.put("connected", connected);
        CastDevice dev = connected ? cur.getCastDevice() : null;
        o.put("device", dev != null ? dev.getFriendlyName() : null);
        return o;
    }

    private void emitState() {
        notifyListeners("state", state(), true);
    }

    @PluginMethod
    public void init(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (cast == null) {
                try {
                    int gms = GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(getContext());
                    if (gms != ConnectionResult.SUCCESS || getContext().getString(R.string.cast_app_id).isEmpty()) {
                        call.resolve(state());
                        return;
                    }
                    cast = CastContext.getSharedInstance(getContext());
                } catch (Exception e) {
                    cast = null;
                }
                if (cast != null) {
                    cast.addCastStateListener(stateListener);
                    SessionManager sm = cast.getSessionManager();
                    sm.addSessionManagerListener(sessionListener, CastSession.class);
                    CastSession cur = sm.getCurrentCastSession();
                    if (cur != null && cur.isConnected()) attach(cur);
                }
            }
            call.resolve(state());
        });
    }

    /** Abre el selector de dispositivos de Android; la sesión llega por el evento «state». */
    @PluginMethod
    public void start(PluginCall call) {
        if (cast == null) { call.reject("Cast no disponible"); return; }
        getActivity().runOnUiThread(() -> {
            try {
                MediaRouteSelector selector = cast.getMergedSelector();
                if (selector == null) { call.reject("Sin selector de Cast"); return; }
                // Tema AppCompat explícito: la actividad puede seguir con el tema del splash
                MediaRouteChooserDialog dialog = new MediaRouteChooserDialog(new ContextThemeWrapper(getActivity(), R.style.AppTheme_NoActionBar));
                dialog.setRouteSelector(selector);
                dialog.show();
                call.resolve();
            } catch (Exception e) {
                call.reject("No se pudo abrir el selector", e);
            }
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (cast == null) { call.resolve(); return; }
        getActivity().runOnUiThread(() -> {
            cast.getSessionManager().endCurrentSession(true);
            call.resolve();
        });
    }

    @PluginMethod
    public void send(PluginCall call) {
        String msg = call.getString("message");
        if (msg == null) { call.reject("Falta el mensaje"); return; }
        getActivity().runOnUiThread(() -> {
            CastSession s = session != null ? session : (cast == null ? null : cast.getSessionManager().getCurrentCastSession());
            if (s == null || !s.isConnected()) { call.reject("Sin sesión"); return; }
            s.sendMessage(NS, msg).setResultCallback(r -> {
                if (r.isSuccess()) call.resolve(); else call.reject("No se pudo enviar");
            });
        });
    }

    @Override
    protected void handleOnDestroy() {
        if (cast != null) {
            cast.removeCastStateListener(stateListener);
            cast.getSessionManager().removeSessionManagerListener(sessionListener, CastSession.class);
        }
        super.handleOnDestroy();
    }
}
