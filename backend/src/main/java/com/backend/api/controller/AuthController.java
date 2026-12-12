package com.backend.api.controller;

import java.time.Duration;
import java.util.Map;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.backend.api.dto.LoginRequest;
import com.backend.api.config.JwtTokenUtil;
import com.backend.api.service.AuthService;
 
/**
 * Authentication endpoints for establishing and ending a browser session.
 *
 * Authentication here means verifying credentials or refresh credentials.
 * Authorization (which roles may access protected resources) is enforced by
 * the Spring Security configuration and JWT authentication filter.
 */
@RestController
@RequestMapping(path = "/auth", headers = "X-Auth-Request=1")
public class AuthController {
    private static final String REFRESH_COOKIE = "__Secure-blog-refresh";
    private static final String REFRESH_MARKER_COOKIE = "blog-refreshable";
 
    private final AuthService authService;
    
    public AuthController(AuthService authService) {
        this.authService = authService;
    }
    
    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest request) {
        // Authentication: verify username/password credentials and issue tokens.
        // The access token authenticates API requests; authorization is checked
        // later according to the security rules for the requested resource.
        var tokens = authService.login(request.getUsername(), request.getPassword());
        HttpHeaders headers = new HttpHeaders();
        headers.setCacheControl(CacheControl.noStore());
        // Keep the refresh credential HttpOnly so it cannot be read by client code.
        headers.add(HttpHeaders.SET_COOKIE, refreshCookie(tokens.get("refreshToken"),
                JwtTokenUtil.REFRESH_TOKEN_VALIDITY));
        // The readable marker only tells the browser that a refresh may be attempted.
        headers.add(HttpHeaders.SET_COOKIE, refreshMarkerCookie("1", JwtTokenUtil.REFRESH_TOKEN_VALIDITY));
        return new ResponseEntity<>(Map.of("accessToken", tokens.get("accessToken")), headers,
                org.springframework.http.HttpStatus.OK);
    }
 
    @PostMapping("/refresh")
    public ResponseEntity<?> refreshToken(
            @CookieValue(name = REFRESH_COOKIE, required = false) String refreshToken) {
        // Authentication: a valid refresh credential may replace an expired access token.
        // It does not itself grant access to resource operations.
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(authService.refreshAccessToken(refreshToken));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout() {
        // Authentication cleanup: expire both browser refresh indicators.
        // Resource authorization separately ends when the access token is discarded.
        HttpHeaders headers = new HttpHeaders();
        headers.add(HttpHeaders.SET_COOKIE, refreshCookie("", Duration.ZERO));
        headers.add(HttpHeaders.SET_COOKIE, refreshMarkerCookie("", Duration.ZERO));
        return new ResponseEntity<>(null, headers, org.springframework.http.HttpStatus.NO_CONTENT);
    }

    private String refreshCookie(String value, Duration maxAge) {
        // Authentication credential: HttpOnly prevents client-side code from
        // reading the refresh token; Secure and Strict cookies limit exposure.
        // Restricting the path to /auth reduces where the browser sends this cookie.
        return ResponseCookie.from(REFRESH_COOKIE, value)
                .httpOnly(true)
                .secure(true)
                .sameSite("Strict")
                .path("/auth")
                .maxAge(maxAge)
                .build()
                .toString();
    }

    private String refreshMarkerCookie(String value, Duration maxAge) {
        // This marker is intentionally readable by client-side code so the browser
        // can decide whether to attempt refresh. It contains no authentication
        // credential and therefore does not grant authorization by itself.
        return ResponseCookie.from(REFRESH_MARKER_COOKIE, value)
                .secure(true)
                .sameSite("Strict")
                .path("/")
                .maxAge(maxAge)
                .build()
                .toString();
    }
}
