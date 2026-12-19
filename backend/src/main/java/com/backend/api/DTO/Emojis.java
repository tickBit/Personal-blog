package com.backend.api.dto;

import java.util.List;

public class Emojis {

    private static final List<String> SUPPORTED_EMOJIS =
            List.of("😄", "😇", "😍", "😎", "🥳", "😞", "😐");

    public static List<String> getAvailableEmojis() {
        return SUPPORTED_EMOJIS;
    }
}
