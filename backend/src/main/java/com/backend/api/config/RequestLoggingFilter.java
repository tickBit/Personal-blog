package com.backend.api.config;

import java.io.IOException;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/** Logs the outcome and duration of each HTTP request without recording request data. */
@Component
public class RequestLoggingFilter extends OncePerRequestFilter {
    private static final Logger log = LoggerFactory.getLogger(RequestLoggingFilter.class);
    private static final String REQUEST_ID = "requestId";

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {
        String requestId = UUID.randomUUID().toString();
        long start = System.nanoTime();
        MDC.put(REQUEST_ID, requestId);
        response.setHeader("X-Request-Id", requestId);

        try {
            filterChain.doFilter(request, response);
        } catch (IOException | ServletException | RuntimeException exception) {
            if (!response.isCommitted()) {
                response.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            }
            throw exception;
        } finally {
            long durationMs = (System.nanoTime() - start) / 1_000_000;
            String message = "http_request method={} path={} status={} durationMs={} requestId={}";
            int status = response.getStatus();
            if (status >= 500) {
                log.error(message, request.getMethod(), request.getRequestURI(), status, durationMs, requestId);
            } else if (status >= 400) {
                log.warn(message, request.getMethod(), request.getRequestURI(), status, durationMs, requestId);
            } else {
                log.info(message, request.getMethod(), request.getRequestURI(), status, durationMs, requestId);
            }
            MDC.remove(REQUEST_ID);
        }
    }
}
