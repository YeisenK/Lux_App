package io.github.yeisenk.lux;

import android.content.Context;
import com.google.android.gms.cast.framework.CastOptions;
import com.google.android.gms.cast.framework.OptionsProvider;
import com.google.android.gms.cast.framework.SessionProvider;
import java.util.List;

/** Opciones de Google Cast: el receptor propio de Lux (https://yeisen.dev/lux/cast/), id en `cast_app_id`. */
public class CastOptionsProvider implements OptionsProvider {
    @Override
    public CastOptions getCastOptions(Context context) {
        return new CastOptions.Builder()
            .setReceiverApplicationId(context.getString(R.string.cast_app_id))
            .setStopReceiverApplicationWhenEndingSession(true)
            // Sin servicio de reconexión en primer plano (no hace falta y añadiría FOREGROUND_SERVICE)
            .setEnableReconnectionService(false)
            .build();
    }

    @Override
    public List<SessionProvider> getAdditionalSessionProviders(Context context) {
        return null;
    }
}
