package de.javan.yaaw;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.JSObject;

public class MainActivity extends BridgeActivity {

    private String pendingShareText;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        captureShareIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        captureShareIntent(intent);
        emitShareIfReady();
    }

    @Override
    public void onResume() {
        super.onResume();
        emitShareIfReady();
    }

    private void captureShareIntent(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) {
            return;
        }
        if (!"text/plain".equals(intent.getType())) {
            return;
        }
        String text = intent.getStringExtra(Intent.EXTRA_TEXT);
        if (text == null || text.isEmpty()) {
            return;
        }
        pendingShareText = text;
        setIntent(new Intent(this, MainActivity.class));
    }

    private void emitShareIfReady() {
        if (pendingShareText == null || getBridge() == null) {
            return;
        }
        JSObject data = new JSObject();
        data.put("text", pendingShareText);
        getBridge().triggerWindowJSEvent("shareReceived", data.toString());
        pendingShareText = null;
    }
}