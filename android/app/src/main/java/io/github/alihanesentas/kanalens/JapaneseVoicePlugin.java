package io.github.alihanesentas.kanalens;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

// Speaks Japanese with whichever text-to-speech engine on the phone has a Japanese voice.
// The WebView cannot speak, and the default engine of some phones has no Japanese.
@CapacitorPlugin(name = "JapaneseVoice")
public class JapaneseVoicePlugin extends Plugin {

    private static final String GOOGLE = "com.google.android.tts";

    private final Handler main = new Handler(Looper.getMainLooper());
    private final List<Runnable> waiting = new ArrayList<>();
    private TextToSpeech voice;
    // An engine that knows Japanese but has not downloaded the voice yet.
    private String installable;
    private boolean searching;

    @Override
    public void load() {
        main.post(this::search);
    }

    @Override
    protected void handleOnDestroy() {
        if (voice != null) voice.shutdown();
        voice = null;
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        main.post(() -> whenFound(() -> {
            if (voice == null) {
                call.reject("No Japanese voice on this phone", "NO_VOICE");
                return;
            }
            voice.speak(text, TextToSpeech.QUEUE_FLUSH, null, "kana-lens");
            call.resolve();
        }));
    }

    @PluginMethod
    public void stop(PluginCall call) {
        main.post(() -> {
            if (voice != null) voice.stop();
            call.resolve();
        });
    }

    // Opens the screen where the voice is downloaded, or the store page of Google's engine.
    @PluginMethod
    public void install(PluginCall call) {
        main.post(() -> {
            Intent data = new Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA);
            data.setPackage(installable != null ? installable : GOOGLE);
            data.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                getContext().startActivity(data);
            } catch (ActivityNotFoundException noEngine) {
                open("market://details?id=" + GOOGLE, "https://play.google.com/store/apps/details?id=" + GOOGLE);
            }
            call.resolve();
        });
    }

    private void open(String... addresses) {
        for (String address : addresses) {
            try {
                getContext().startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(address)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                return;
            } catch (ActivityNotFoundException ignored) {
                // Try the next address.
            }
        }
    }

    // Runs once the search is over. A voice installed since the last search is looked for again.
    private void whenFound(Runnable then) {
        waiting.add(then);
        if (voice == null && !searching) search();
    }

    private void found() {
        searching = false;
        List<Runnable> ready = new ArrayList<>(waiting);
        waiting.clear();
        for (Runnable then : ready) then.run();
    }

    // The default engine is asked first, as the owner chose it; then Google's, then the others.
    private void search() {
        searching = true;
        installable = null;
        start(null, (first) -> {
            List<String> others = new ArrayList<>();
            if (first != null) {
                String chosen = first.getDefaultEngine();
                for (TextToSpeech.EngineInfo engine : first.getEngines()) {
                    if (engine.name.equals(chosen)) continue;
                    if (engine.name.equals(GOOGLE)) others.add(0, engine.name);
                    else others.add(engine.name);
                }
                if (take(first, chosen)) return;
            } else {
                others.add(GOOGLE);
            }
            next(others);
        });
    }

    private void next(List<String> engines) {
        if (engines.isEmpty()) {
            found();
            return;
        }
        String engine = engines.remove(0);
        start(engine, (started) -> {
            if (started != null && take(started, engine)) return;
            next(engines);
        });
    }

    private boolean take(TextToSpeech engine, String name) {
        int japanese = engine.isLanguageAvailable(Locale.JAPAN);
        if (japanese >= TextToSpeech.LANG_AVAILABLE) {
            engine.setLanguage(Locale.JAPAN);
            engine.setSpeechRate(0.9f);
            voice = engine;
            found();
            return true;
        }
        if (japanese == TextToSpeech.LANG_MISSING_DATA && installable == null) installable = name;
        engine.shutdown();
        return false;
    }

    private interface Started {
        void run(TextToSpeech engine);
    }

    // Hands over the engine once it is ready, or null if it would not start.
    private void start(String name, Started then) {
        TextToSpeech[] engine = new TextToSpeech[1];
        // The answer can come before the constructor returns, so it is handled on the next turn.
        TextToSpeech.OnInitListener ready = (status) -> main.post(() -> {
            if (status == TextToSpeech.SUCCESS) {
                then.run(engine[0]);
            } else {
                engine[0].shutdown();
                then.run(null);
            }
        });
        engine[0] = name == null ? new TextToSpeech(getContext(), ready) : new TextToSpeech(getContext(), ready, name);
    }
}
