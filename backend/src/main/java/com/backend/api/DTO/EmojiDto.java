package com.backend.api.dto;

import java.util.List;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;

public class EmojiDto {

    private static final List<String> emojis = Emojis.getAvailableEmojis();

    @NotBlank
    private String emoji;
    
    public EmojiDto() {
        
    }
    
    public void setEmoji(String emoji) {
        this.emoji = emoji;
    }
    
    public String getEmoji() {
        return emoji;
    }

    @AssertTrue(message = "Unsupported emoji")
    public boolean isEmojiSupported() {
        return emoji == null || emojis.contains(emoji);
    }
    
}
