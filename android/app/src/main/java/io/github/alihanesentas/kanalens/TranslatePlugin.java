package io.github.alihanesentas.kanalens;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.tasks.Task;
import com.google.mlkit.common.model.DownloadConditions;
import com.google.mlkit.common.model.RemoteModelManager;
import com.google.mlkit.nl.translate.TranslateLanguage;
import com.google.mlkit.nl.translate.TranslateRemoteModel;
import com.google.mlkit.nl.translate.Translation;
import com.google.mlkit.nl.translate.Translator;
import com.google.mlkit.nl.translate.TranslatorOptions;
import java.util.HashMap;
import java.util.Map;

// Translates with ML Kit on the phone. Each pair of languages keeps one translator open,
// as opening one loads its model into memory, which takes far longer than a translation.
@CapacitorPlugin(name = "Translate")
public class TranslatePlugin extends Plugin {

    private static final class Open {
        final Translator translator;
        // Done once the models of both languages are on the phone.
        final Task<Void> ready;

        Open(Translator translator) {
            this.translator = translator;
            this.ready = translator.downloadModelIfNeeded(anyNetwork());
        }
    }

    private final Map<String, Open> open = new HashMap<>();

    // A phone without a SIM card is only online over Wi-Fi anyway; one with a SIM card should not wait for it.
    private static DownloadConditions anyNetwork() {
        return new DownloadConditions.Builder().build();
    }

    private synchronized Open translator(String from, String to) {
        String pair = from + ">" + to;
        Open found = open.get(pair);
        // A failed download is tried again with a new translator.
        if (found != null && found.ready.isComplete() && !found.ready.isSuccessful()) {
            found.translator.close();
            found = null;
        }
        if (found == null) {
            TranslatorOptions options = new TranslatorOptions.Builder().setSourceLanguage(from).setTargetLanguage(to).build();
            found = new Open(Translation.getClient(options));
            open.put(pair, found);
        }
        return found;
    }

    private static String language(PluginCall call, String key) {
        String tag = call.getString(key);
        return tag == null ? null : TranslateLanguage.fromLanguageTag(tag);
    }

    @PluginMethod
    public void downloadModel(PluginCall call) {
        String language = language(call, "language");
        if (language == null) {
            call.reject("Unknown language");
            return;
        }
        RemoteModelManager.getInstance()
            .download(new TranslateRemoteModel.Builder(language).build(), anyNetwork())
            .addOnSuccessListener((done) -> call.resolve())
            .addOnFailureListener((error) -> call.reject("The translation model could not be downloaded", error));
    }

    @PluginMethod
    public void translate(PluginCall call) {
        String text = call.getString("text");
        String from = language(call, "sourceLanguage");
        String to = language(call, "targetLanguage");
        if (text == null || from == null || to == null) {
            call.reject("A text and two known languages are needed");
            return;
        }
        Open pair = translator(from, to);
        pair.ready
            .onSuccessTask((done) -> pair.translator.translate(text))
            .addOnSuccessListener((translated) -> {
                JSObject result = new JSObject();
                result.put("text", translated);
                call.resolve(result);
            })
            .addOnFailureListener((error) -> call.reject("The text could not be translated", error));
    }

    @Override
    protected synchronized void handleOnDestroy() {
        for (Open pair : open.values()) pair.translator.close();
        open.clear();
    }
}
