package io.github.yeisenk.lux;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.Intent;
import android.graphics.Typeface;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * Elegir el estilo del widget al colocarlo (y después, con «Ajustes del widget» del sistema).
 * Muestra una vista previa de cada estilo con el contenido de hoy del widget; tocar una la aplica.
 */
public class WidgetConfigActivity extends Activity {

    private int widgetId = AppWidgetManager.INVALID_APPWIDGET_ID;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setResult(RESULT_CANCELED);
        Bundle extras = getIntent().getExtras();
        if (extras != null) widgetId = extras.getInt(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        if (widgetId == AppWidgetManager.INVALID_APPWIDGET_ID) {
            finish();
            return;
        }
        // Si el usuario sale sin elegir, el widget queda con el estilo actual (no se descarta).
        Intent ok = new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
        setResult(RESULT_OK, ok);
        VerseWidgetProvider.refreshAll(this);
        DailyWidgetProvider.refreshAll(this);

        // Vista previa con el contenido del widget que se está configurando (versículo, santo, Evangelio o Rosario).
        String[] verse = null;
        AppWidgetProviderInfo info = AppWidgetManager.getInstance(this).getAppWidgetInfo(widgetId);
        DailyWidgetProvider daily = info == null ? null : DailyWidgetProvider.forClassName(info.provider.getClassName());
        if (daily != null) verse = daily.preview(this);
        if (verse == null) verse = VerseWidgetProvider.verseForToday(this);
        WidgetStyle current = WidgetStyle.forWidget(this, widgetId);

        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        int pad = dp(20);
        list.setPadding(pad, dp(28), pad, pad);
        list.setBackgroundColor(0xFF000000);

        TextView title = new TextView(this);
        title.setText("Estilo del widget");
        title.setTextColor(0xFFECECEE);
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        list.addView(title);
        TextView sub = new TextView(this);
        sub.setText("Toca el que prefieras. Puedes cambiarlo después manteniendo pulsado el widget o desde Ajustes de Lux.");
        sub.setTextColor(0xFF96969C);
        sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        sub.setPadding(0, dp(6), 0, dp(14));
        list.addView(sub);

        for (WidgetStyle s : WidgetStyle.ALL) list.addView(preview(s.resolve(this), verse, s.id.equals(current.id)));

        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(0xFF000000);
        scroll.addView(list);
        setContentView(scroll);
    }

    private View preview(WidgetStyle s, String[] verse, boolean selected) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackgroundResource(s.background);
        card.setPadding(dp(16), dp(12), dp(16), dp(12));

        TextView name = new TextView(this);
        name.setText((selected ? "✓ " : "") + s.label.toUpperCase());
        name.setTextColor(s.accent);
        name.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        name.setLetterSpacing(0.08f);
        card.addView(name);

        TextView text = new TextView(this);
        text.setText(verse[0]);
        text.setTextColor(s.text);
        text.setTypeface(Typeface.SERIF);
        text.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        text.setMaxLines(3);
        text.setEllipsize(android.text.TextUtils.TruncateAt.END);
        text.setPadding(0, dp(6), 0, dp(4));
        card.addView(text);

        TextView ref = new TextView(this);
        ref.setText(verse[1]);
        ref.setTextColor(s.muted);
        ref.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        ref.setGravity(Gravity.END);
        card.addView(ref);

        card.setContentDescription("Estilo " + s.label);
        card.setOnClickListener(v -> choose(s));

        // El translúcido se ve sobre una imagen cualquiera: se muestra sobre un degradado de muestra.
        FrameLayout wrap = new FrameLayout(this);
        if (s.id.equals("translucido")) wrap.setBackgroundResource(R.drawable.widget_preview_wallpaper);
        wrap.addView(card);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(12);
        wrap.setLayoutParams(lp);
        return wrap;
    }

    private void choose(WidgetStyle s) {
        WidgetStyle.setForWidget(this, widgetId, s.id);
        VerseWidgetProvider.refreshAll(this);
        DailyWidgetProvider.refreshAll(this);
        setResult(RESULT_OK, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId));
        finish();
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }
}
