package io.github.yeisenk.lux;

import android.app.WallpaperManager;
import android.appwidget.AppWidgetManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.content.ComponentName;
import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.HapticFeedbackConstants;
import android.view.View;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.getcapacitor.PermissionState;
import org.json.JSONObject;

/** Puente web → widgets: la app guarda los datos del día (versículo, santo, Evangelio, Rosario) y repinta los widgets. */
@CapacitorPlugin(
    name = "LuxWidget",
    permissions = { @Permission(alias = "storage", strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE }) }
)
public class LuxWidgetPlugin extends Plugin {

    @PluginMethod
    public void setToday(PluginCall call) {
        String date = call.getString("date");
        String text = call.getString("text");
        String ref = call.getString("ref");
        if (date == null || text == null || ref == null || text.trim().isEmpty()) {
            call.reject("Faltan date, text o ref");
            return;
        }
        try {
            JSONObject o = new JSONObject();
            o.put("date", date);
            o.put("text", text.trim());
            o.put("ref", ref);
            o.put("version", call.getString("version", ""));
            o.put("label", call.getString("label", ""));
            String href = call.getString("href", "");
            o.put("href", href != null && href.startsWith("/leer/?") ? href : "");
            Context ctx = getContext();
            ctx.getSharedPreferences(VerseWidgetProvider.PREFS, Context.MODE_PRIVATE)
                .edit()
                .putString(VerseWidgetProvider.KEY_TODAY, o.toString())
                .apply();
            VerseWidgetProvider.refreshAll(ctx);
            call.resolve(new JSObject());
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    /** Santo del día: nombre vacío = hoy no hay santo en el calendario elegido. */
    @PluginMethod
    public void setSaint(PluginCall call) {
        String date = call.getString("date");
        if (date == null) {
            call.reject("Falta date");
            return;
        }
        try {
            JSONObject o = new JSONObject();
            o.put("date", date);
            o.put("name", str(call, "name"));
            o.put("rank", str(call, "rank"));
            String image = str(call, "image");
            o.put("image", image.matches("/art/[a-z0-9._-]+\\.webp") ? image : "");
            o.put("href", path(call.getString("href", "")));
            save(call, "saint", o);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    /** Evangelio del día: cita y comienzo del texto. */
    @PluginMethod
    public void setGospel(PluginCall call) {
        String date = call.getString("date");
        String text = call.getString("text");
        String ref = call.getString("ref");
        if (date == null || text == null || ref == null || text.trim().isEmpty()) {
            call.reject("Faltan date, ref o text");
            return;
        }
        try {
            JSONObject o = new JSONObject();
            o.put("date", date);
            o.put("ref", ref);
            o.put("text", text.trim());
            o.put("version", str(call, "version"));
            o.put("href", path(call.getString("href", "")));
            save(call, "gospel", o);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    /** Rosario de hoy: conjunto de misterios del día de oración. */
    @PluginMethod
    public void setRosary(PluginCall call) {
        String date = call.getString("date");
        String title = call.getString("title");
        if (date == null || title == null || title.trim().isEmpty()) {
            call.reject("Faltan date o title");
            return;
        }
        try {
            JSONObject o = new JSONObject();
            o.put("date", date);
            o.put("set", str(call, "set"));
            o.put("title", title.trim());
            o.put("body", str(call, "body"));
            o.put("href", path(call.getString("href", "")));
            save(call, "rosary", o);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    private void save(PluginCall call, String key, JSONObject o) {
        Context ctx = getContext();
        ctx.getSharedPreferences(VerseWidgetProvider.PREFS, Context.MODE_PRIVATE).edit().putString(key, o.toString()).apply();
        DailyWidgetProvider.refreshAll(ctx);
        call.resolve(new JSObject());
    }

    private static String str(PluginCall call, String name) {
        String v = call.getString(name, "");
        return v == null ? "" : v.trim();
    }

    /** Solo rutas internas conocidas (las mismas que acepta lib/native/widget.ts). */
    private static String path(String href) {
        return href != null && href.matches("/(leer/\\?|santo/\\?id=|hoy/?$|rosario/?$|calendario/?$).*") ? href : "";
    }

    /** Estilo de todos los widgets, elegido en Ajustes de la app. */
    @PluginMethod
    public void setStyle(PluginCall call) {
        String style = call.getString("style", "");
        if (WidgetStyle.byId(style) == null) {
            call.reject("Estilo desconocido");
            return;
        }
        Context ctx = getContext();
        int[] verse = AppWidgetManager.getInstance(ctx).getAppWidgetIds(new ComponentName(ctx, VerseWidgetProvider.class));
        int[] daily = DailyWidgetProvider.allIds(ctx);
        int[] ids = new int[verse.length + daily.length];
        System.arraycopy(verse, 0, ids, 0, verse.length);
        System.arraycopy(daily, 0, ids, verse.length, daily.length);
        WidgetStyle.setDefault(ctx, style, ids);
        VerseWidgetProvider.refreshAll(ctx);
        DailyWidgetProvider.refreshAll(ctx);
        JSObject r = new JSObject();
        r.put("widgets", ids.length);
        call.resolve(r);
    }

    /** Guarda una imagen (base64) en la galería: Pictures/Lux. API 29+ con MediaStore; API 24-28 pide WRITE_EXTERNAL_STORAGE. */
    /**
     * Pone una imagen (base64, JPEG/PNG/WebP) como fondo de pantalla.
     * target: "home" (pantalla de inicio), "lock" (bloqueo) o "both". Requiere SET_WALLPAPER (permiso normal, sin diálogo).
     */
    @PluginMethod
    public void setWallpaper(PluginCall call) {
        String data = call.getString("data");
        String target = call.getString("target", "both");
        if (data == null) {
            call.reject("Falta data");
            return;
        }
        new Thread(() -> {
            try {
                byte[] bytes = Base64.decode(data, Base64.DEFAULT);
                Bitmap bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
                if (bmp == null) {
                    call.reject("Imagen no válida");
                    return;
                }
                WallpaperManager wm = WallpaperManager.getInstance(getContext());
                if (!wm.isWallpaperSupported() || (Build.VERSION.SDK_INT >= 24 && !wm.isSetWallpaperAllowed())) {
                    call.reject("Este dispositivo no permite cambiar el fondo");
                    return;
                }
                if (Build.VERSION.SDK_INT >= 24) {
                    int flags = "home".equals(target) ? WallpaperManager.FLAG_SYSTEM
                        : "lock".equals(target) ? WallpaperManager.FLAG_LOCK
                        : (WallpaperManager.FLAG_SYSTEM | WallpaperManager.FLAG_LOCK);
                    wm.setBitmap(bmp, null, true, flags);
                } else {
                    wm.setBitmap(bmp);
                }
                bmp.recycle();
                call.resolve();
            } catch (Exception e) {
                call.reject("No se pudo poner el fondo: " + e.getMessage());
            }
        }).start();
    }

    @PluginMethod
    public void saveImage(PluginCall call) {
        if (call.getString("data") == null || call.getString("fileName") == null) {
            call.reject("Faltan data o fileName");
            return;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q && getPermissionState("storage") != PermissionState.GRANTED) {
            requestPermissionForAlias("storage", call, "storagePermsCallback");
            return;
        }
        doSaveImage(call);
    }

    @PermissionCallback
    private void storagePermsCallback(PluginCall call) {
        if (getPermissionState("storage") == PermissionState.GRANTED) {
            doSaveImage(call);
        } else {
            call.reject("Permiso de almacenamiento denegado");
        }
    }

    private void doSaveImage(PluginCall call) {
        final String data = call.getString("data");
        final String name = safeName(call.getString("fileName"));
        final String mime = call.getString("mimeType", "image/jpeg");
        final Context ctx = getContext();
        getBridge().execute(() -> {
            try {
                byte[] bytes = Base64.decode(data, Base64.DEFAULT);
                String uri;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentResolver cr = ctx.getContentResolver();
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
                    v.put(MediaStore.Images.Media.MIME_TYPE, mime);
                    v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Lux");
                    v.put(MediaStore.Images.Media.IS_PENDING, 1);
                    Uri item = cr.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                    if (item == null) throw new java.io.IOException("No se pudo crear la imagen en la galería");
                    try (OutputStream out = cr.openOutputStream(item)) {
                        if (out == null) throw new java.io.IOException("No se pudo abrir la imagen");
                        out.write(bytes);
                    } catch (Exception e) {
                        cr.delete(item, null, null);
                        throw e;
                    }
                    ContentValues done = new ContentValues();
                    done.put(MediaStore.Images.Media.IS_PENDING, 0);
                    cr.update(item, done, null, null);
                    uri = item.toString();
                } else {
                    File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES), "Lux");
                    if (!dir.isDirectory() && !dir.mkdirs()) throw new java.io.IOException("No se pudo crear Pictures/Lux");
                    File f = new File(dir, name);
                    try (FileOutputStream out = new FileOutputStream(f)) {
                        out.write(bytes);
                    }
                    MediaScannerConnection.scanFile(ctx, new String[] { f.getAbsolutePath() }, new String[] { mime }, null);
                    uri = Uri.fromFile(f).toString();
                }
                JSObject r = new JSObject();
                r.put("uri", uri);
                call.resolve(r);
            } catch (Exception e) {
                call.reject(e.getMessage() != null ? e.getMessage() : "No se pudo guardar la imagen");
            }
        });
    }

    private static String safeName(String n) {
        String s = n.replaceAll("[\\\\/:*?\"<>|]", "_");
        return s.isEmpty() ? "lux.jpg" : s;
    }

    /**
     * Respuesta háptica del sistema (la misma que usa One UI): `performHapticFeedback` sobre el WebView,
     * sin permiso VIBRATE y respetando el ajuste «Respuesta táctil» del teléfono.
     * Tipos: longPress, dragStart, tick, drop, confirm, remove.
     */
    @PluginMethod
    public void haptic(PluginCall call) {
        String type = call.getString("type", "tick");
        int c;
        int api = Build.VERSION.SDK_INT;
        switch (type) {
            case "longPress": c = HapticFeedbackConstants.LONG_PRESS; break;
            case "dragStart": c = api >= 34 ? HapticFeedbackConstants.DRAG_START : HapticFeedbackConstants.LONG_PRESS; break;
            case "drop": c = api >= 34 ? HapticFeedbackConstants.GESTURE_END : (api >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.VIRTUAL_KEY); break;
            case "confirm": c = api >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.VIRTUAL_KEY; break;
            case "remove": c = api >= 34 ? HapticFeedbackConstants.TOGGLE_OFF : (api >= 30 ? HapticFeedbackConstants.REJECT : HapticFeedbackConstants.LONG_PRESS); break;
            default: c = api >= 34 ? HapticFeedbackConstants.SEGMENT_TICK : HapticFeedbackConstants.CLOCK_TICK;
        }
        final int constant = c;
        getActivity().runOnUiThread(() -> {
            View v = getBridge().getWebView();
            if (v != null) v.performHapticFeedback(constant);
            call.resolve();
        });
    }
}
