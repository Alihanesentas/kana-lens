package io.github.alihanesentas.kanalens;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

// The WebView cannot download the files the page makes, so Android asks where to keep them:
// Downloads, Drive or any other place. No permission is needed for this.
@CapacitorPlugin(name = "SaveFile")
public class SaveFilePlugin extends Plugin {

    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name");
        if (name == null || call.getString("text") == null) {
            call.reject("A name and a text are needed");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(call.getString("type", "text/plain"));
        intent.putExtra(Intent.EXTRA_TITLE, name);
        startActivityForResult(call, intent, "placeChosen");
    }

    @ActivityCallback
    private void placeChosen(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri place = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || place == null) {
            call.reject("No place was chosen", "CANCELLED");
            return;
        }
        // "wt" empties a file that is written over.
        try (OutputStream out = getContext().getContentResolver().openOutputStream(place, "wt")) {
            if (out == null) throw new IOException("The file could not be opened");
            out.write(call.getString("text", "").getBytes(StandardCharsets.UTF_8));
            call.resolve();
        } catch (IOException error) {
            call.reject("The file could not be written", error);
        }
    }
}
