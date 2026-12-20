package id.avara.app;

import android.speech.tts.TextToSpeech;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;

/* Suara jawaban Avara AI di APK lewat mesin TextToSpeech bawaan Android. WebView tidak punya
   `window.speechSynthesis`, jadi `speak()` di src/lib/view/speak.js dulu diam saja di APK.
   Semua panggilan dijalankan di thread utama: callback init TextToSpeech juga datang di sana, jadi
   tidak perlu penguncian. Teks yang diminta sebelum mesin siap ditahan (hanya yang terakhir) lalu dibacakan.
   Dipasang oleh scripts/android-setup.mjs (izin `queries` TTS_SERVICE dibutuhkan Android 11+). */
@CapacitorPlugin(name = "AvaraSuara")
public class AvaraSuaraPlugin extends Plugin {
    private TextToSpeech tts;
    private boolean siap = false;
    private String menunggu = null;

    private void ucapkan(String teks) {
        int maks = TextToSpeech.getMaxSpeechInputLength();
        if (teks.length() > maks) teks = teks.substring(0, maks);
        tts.speak(teks, TextToSpeech.QUEUE_FLUSH, null, "avara");
    }

    private void mulai() {
        if (tts != null) return;
        tts = new TextToSpeech(getContext().getApplicationContext(), status -> {
            if (status != TextToSpeech.SUCCESS || tts == null) {
                if (tts != null) tts.shutdown();
                tts = null;
                siap = false;
                menunggu = null;
                return;
            }
            /* Suara Indonesia bila ada; bila datanya belum terpasang tetap memakai bahasa bawaan mesin. */
            tts.setLanguage(new Locale("id", "ID"));
            siap = true;
            if (menunggu != null) {
                String t = menunggu;
                menunggu = null;
                ucapkan(t);
            }
        });
    }

    /* { teks }: bacakan, menggantikan yang sedang dibacakan. */
    @PluginMethod
    public void bicara(PluginCall call) {
        final String teks = call.getString("teks", "");
        if (teks == null || teks.trim().isEmpty()) { call.resolve(); return; }
        getActivity().runOnUiThread(() -> {
            mulai();
            if (siap && tts != null) ucapkan(teks);
            else menunggu = teks;
            call.resolve();
        });
    }

    @PluginMethod
    public void henti(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            menunggu = null;
            if (tts != null && siap) tts.stop();
            call.resolve();
        });
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) tts.shutdown();
        tts = null;
        siap = false;
    }
}
