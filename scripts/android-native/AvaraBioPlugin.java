package id.avara.app;

import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.Executor;
import java.util.concurrent.atomic.AtomicBoolean;

/* Sidik jari untuk layar kunci Avara lewat dialog biometrik bawaan Android (BiometricPrompt), bukan WebAuthn:
   WebAuthn tidak andal di WebView. Hanya biometrik KUAT yang diterima; PIN tetap jalan pintas cadangan di aplikasi.
   Dipasang oleh scripts/android-setup.mjs. */
@CapacitorPlugin(name = "AvaraBio")
public class AvaraBioPlugin extends Plugin {

    /* { ada, status }: status = ok | belum_daftar | tidak_ada | lain. */
    @PluginMethod
    public void status(PluginCall call) {
        int r = BiometricManager.from(getContext()).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG);
        String s = r == BiometricManager.BIOMETRIC_SUCCESS ? "ok"
                : r == BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED ? "belum_daftar"
                : r == BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE ? "tidak_ada" : "lain";
        JSObject o = new JSObject();
        o.put("ada", r == BiometricManager.BIOMETRIC_SUCCESS);
        o.put("status", s);
        call.resolve(o);
    }

    /* Hasil: ok | batal | terkunci | terlalu_banyak | gagal. `maks` = jumlah sidik jari salah yang ditoleransi. */
    @PluginMethod
    public void tanya(PluginCall call) {
        final String judul = call.getString("judul", "Buka Avara");
        final String sub = call.getString("sub", "");
        final String batal = call.getString("batal", "Pakai PIN");
        final int maks = call.getInt("maks", 3);
        getActivity().runOnUiThread(() -> {
            final AtomicBoolean selesai = new AtomicBoolean(false);
            final int[] salah = {0};
            final BiometricPrompt[] prompt = new BiometricPrompt[1];
            final Runnable[] akhir = new Runnable[1];
            final String[] hasil = {"gagal"};
            akhir[0] = () -> {
                if (!selesai.compareAndSet(false, true)) return;
                JSObject o = new JSObject();
                o.put("hasil", hasil[0]);
                call.resolve(o);
            };
            Executor ex = ContextCompat.getMainExecutor(getContext());
            BiometricPrompt.AuthenticationCallback cb = new BiometricPrompt.AuthenticationCallback() {
                @Override
                public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) {
                    hasil[0] = "ok";
                    akhir[0].run();
                }

                @Override
                public void onAuthenticationError(int code, CharSequence msg) {
                    if (code == BiometricPrompt.ERROR_USER_CANCELED || code == BiometricPrompt.ERROR_NEGATIVE_BUTTON) hasil[0] = "batal";
                    else if (code == BiometricPrompt.ERROR_LOCKOUT || code == BiometricPrompt.ERROR_LOCKOUT_PERMANENT) hasil[0] = "terkunci";
                    else hasil[0] = "gagal";
                    akhir[0].run();
                }

                @Override
                public void onAuthenticationFailed() {
                    salah[0]++;
                    if (salah[0] >= maks) {
                        hasil[0] = "terlalu_banyak";
                        akhir[0].run();
                        prompt[0].cancelAuthentication();
                    }
                }
            };
            try {
                BiometricPrompt.PromptInfo.Builder b = new BiometricPrompt.PromptInfo.Builder()
                        .setTitle(judul)
                        .setNegativeButtonText(batal)
                        .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                        .setConfirmationRequired(false);
                if (!sub.isEmpty()) b.setSubtitle(sub);
                prompt[0] = new BiometricPrompt(getActivity(), ex, cb);
                prompt[0].authenticate(b.build());
            } catch (Exception e) {
                hasil[0] = "gagal";
                akhir[0].run();
            }
        });
    }
}
