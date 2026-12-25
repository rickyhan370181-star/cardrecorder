package cn.zhanmai.mingpianjia;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;

@CapacitorPlugin(
    name = "VoiceInput",
    permissions = {
        @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = "microphone")
    }
)
public class VoiceInputPlugin extends Plugin {
    private SpeechRecognizer activeRecognizer;

    @PluginMethod
    public void startVoiceInput(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "microphonePermsCallback");
            return;
        }
        launchVoiceRecognizer(call);
    }

    @PermissionCallback
    private void microphonePermsCallback(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            launchVoiceRecognizer(call);
        } else {
            call.reject("未获得麦克风权限，请在手机设置中开启录音权限", "permission-denied");
        }
    }

    private Intent buildSpeechIntent() {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "zh-CN");
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "zh-CN");
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "请开始说话，说完自动转为文字");
        return intent;
    }

    private void launchVoiceRecognizer(PluginCall call) {
        Intent intent = buildSpeechIntent();
        if (intent.resolveActivity(getContext().getPackageManager()) != null) {
            try {
                startActivityForResult(call, intent, "handleSpeechResult");
                return;
            } catch (Exception ignored) {
                // Fall through to headless SpeechRecognizer if Activity launch fails
            }
        }

        if (SpeechRecognizer.isRecognitionAvailable(getContext())) {
            getActivity().runOnUiThread(() -> startHeadlessRecognizer(call));
            return;
        }

        call.reject("当前手机未配置系统语音识别服务", "no-recognizer");
    }

    private void startHeadlessRecognizer(PluginCall call) {
        destroyActiveRecognizer();
        try {
            activeRecognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
            activeRecognizer.setRecognitionListener(
                new RecognitionListener() {
                    private boolean resolved = false;

                    @Override
                    public void onReadyForSpeech(Bundle params) {}

                    @Override
                    public void onBeginningOfSpeech() {}

                    @Override
                    public void onRmsChanged(float rmsdB) {}

                    @Override
                    public void onBufferReceived(byte[] buffer) {}

                    @Override
                    public void onEndOfSpeech() {}

                    @Override
                    public void onError(int error) {
                        if (resolved) return;
                        resolved = true;
                        destroyActiveRecognizer();
                        if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                            JSObject ret = new JSObject();
                            ret.put("text", "");
                            ret.put("noSpeech", true);
                            call.resolve(ret);
                        } else if (error == SpeechRecognizer.ERROR_NETWORK || error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT) {
                            call.reject("系统语音引擎联网失败", "network");
                        } else if (error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                            call.reject("未获得麦克风权限", "permission-denied");
                        } else {
                            call.reject("当前系统语音识别服务暂不可用", "no-recognizer");
                        }
                    }

                    @Override
                    public void onResults(Bundle results) {
                        if (resolved) return;
                        resolved = true;
                        destroyActiveRecognizer();
                        ArrayList<String> matches = results != null
                            ? results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                            : null;
                        String text = (matches != null && !matches.isEmpty()) ? matches.get(0) : "";
                        JSObject ret = new JSObject();
                        ret.put("text", text);
                        call.resolve(ret);
                    }

                    @Override
                    public void onPartialResults(Bundle partialResults) {}

                    @Override
                    public void onEvent(int eventType, Bundle params) {}
                }
            );
            activeRecognizer.startListening(buildSpeechIntent());
        } catch (Exception e) {
            destroyActiveRecognizer();
            call.reject("当前系统语音识别服务暂不可用", "no-recognizer");
        }
    }

    @ActivityCallback
    private void handleSpeechResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
            ArrayList<String> matches = result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            String text = (matches != null && !matches.isEmpty()) ? matches.get(0) : "";
            JSObject ret = new JSObject();
            ret.put("text", text);
            call.resolve(ret);
        } else {
            JSObject ret = new JSObject();
            ret.put("text", "");
            ret.put("cancelled", true);
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void stopVoiceInput(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (activeRecognizer != null) {
                try {
                    activeRecognizer.stopListening();
                } catch (Exception ignored) {}
            }
            call.resolve();
        });
    }

    private void destroyActiveRecognizer() {
        if (activeRecognizer != null) {
            try {
                activeRecognizer.destroy();
            } catch (Exception ignored) {}
            activeRecognizer = null;
        }
    }

    @Override
    protected void handleOnDestroy() {
        destroyActiveRecognizer();
        super.handleOnDestroy();
    }
}
