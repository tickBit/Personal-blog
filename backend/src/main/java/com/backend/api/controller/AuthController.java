package com.backend.api.controller;

import java.time.Duration;
import java.util.Map;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.backend.api.DTO.LoginRequest;
import com.backend.api.config.JwtTokenUtil;
import com.backend.api.service.AuthService;
 
@RestController
@RequestMapping(path = "/auth", headers = "X-Auth-Request=1")
public class AuthController {
    private static final String REFRESH_COOKIE = "__Secure-blog-refresh";
 
    private final AuthService authService;
    
    public AuthController(AuthService authService) {
        this.authService = authService;
    }
    
    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest request) {
        var tokens = authService.login(request.getUsername(), request.getPassword());
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .header(HttpHeaders.SET_COOKIE, refreshCookie(tokens.get("refreshToken"),
                        JwtTokenUtil.REFRESH_TOKEN_VALIDITY))
                .body(Map.of("accessToken", tokens.get("accessToken")));
    }
 
    @PostMapping("/refresh")
    public ResponseEntity<?> refreshToken(
            @CookieValue(name = REFRESH_COOKIE, required = false) String refreshToken) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(authService.refreshAccessToken(refreshToken));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout() {
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, refreshCookie("", Duration.ZERO))
                .build();
    }

    private String refreshCookie(String value, Duration maxAge) {
        return ResponseCookie.from(REFRESH_COOKIE, value)
                .httpOnly(true)
                .secure(true)
                .sameSite("Strict")
                .path("/auth")
                .maxAge(maxAge)
                .build()
                .toString();
    }
}
