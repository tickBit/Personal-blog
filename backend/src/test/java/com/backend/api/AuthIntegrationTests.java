package com.backend.api;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import com.backend.api.config.JwtTokenUtil;
import com.backend.api.entity.User;
import com.backend.api.repository.UserRepository;
import jakarta.servlet.http.Cookie;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.cookie;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
		"spring.datasource.url=jdbc:h2:mem:auth-test;DB_CLOSE_DELAY=-1;DB_CLOSE_ON_EXIT=FALSE",
		"spring.datasource.driver-class-name=org.h2.Driver",
		"spring.jpa.database-platform=org.hibernate.dialect.H2Dialect"
})
@AutoConfigureMockMvc
class AuthIntegrationTests {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private PasswordEncoder passwordEncoder;

	@Autowired
	private JwtTokenUtil jwtTokenUtil;

	@BeforeEach
	void seedUser() {
		userRepository.deleteAll();
		userRepository.save(new User("admin", passwordEncoder.encode("password"), "ROLE_ADMIN"));
	}

	@Test
	void loginReturnsAccessTokenAndSetsRefreshCookie() throws Exception {
		mockMvc.perform(post("/auth/login")
				.header("X-Auth-Request", "1")
				.contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"username":"admin","password":"password"}
						"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.accessToken").isString())
				.andExpect(jsonPath("$.refreshToken").doesNotExist())
				.andExpect(cookie().httpOnly("__Secure-blog-refresh", true))
				.andExpect(cookie().secure("__Secure-blog-refresh", true))
				.andExpect(cookie().sameSite("__Secure-blog-refresh", "Strict"))
				.andExpect(cookie().value("blog-refreshable", "1"))
				.andExpect(cookie().httpOnly("blog-refreshable", false))
				.andExpect(cookie().secure("blog-refreshable", true))
				.andExpect(cookie().path("blog-refreshable", "/"));
	}

	@Test
	void loginRejectsInvalidPassword() throws Exception {
		mockMvc.perform(post("/auth/login")
				.header("X-Auth-Request", "1")
				.contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"username":"admin","password":"wrong"}
						"""))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void loginRejectsUnknownUser() throws Exception {
		mockMvc.perform(post("/auth/login")
				.header("X-Auth-Request", "1")
				.contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"username":"missing","password":"password"}
						"""))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void refreshEndpointReturnsNewAccessToken() throws Exception {
		String refreshToken = jwtTokenUtil.generateRefreshToken("admin");

		mockMvc.perform(post("/auth/refresh")
				.header("X-Auth-Request", "1")
				.cookie(new Cookie("__Secure-blog-refresh", refreshToken)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.accessToken").isString());
	}

	@Test
	void refreshEndpointRejectsAccessToken() throws Exception {
		String accessToken = jwtTokenUtil.generateAccessToken("admin");

		mockMvc.perform(post("/auth/refresh")
				.header("X-Auth-Request", "1")
				.cookie(new Cookie("__Secure-blog-refresh", accessToken)))
				.andExpect(status().isForbidden());
	}

	@Test
	void logoutExpiresTheRefreshCookie() throws Exception {
		mockMvc.perform(post("/auth/logout").header("X-Auth-Request", "1"))
				.andExpect(status().isNoContent())
				.andExpect(cookie().maxAge("__Secure-blog-refresh", 0))
				.andExpect(cookie().path("__Secure-blog-refresh", "/auth"))
				.andExpect(cookie().value("blog-refreshable", ""))
				.andExpect(cookie().maxAge("blog-refreshable", 0))
				.andExpect(cookie().path("blog-refreshable", "/"));
	}

	@Test
	void refreshRequiresTheAuthRequestHeader() throws Exception {
		mockMvc.perform(post("/auth/refresh")
				.cookie(new Cookie("__Secure-blog-refresh", jwtTokenUtil.generateRefreshToken("admin"))))
				.andExpect(status().is4xxClientError());
	}

	@Test
	void accessTokenCanAuthenticateProtectedAdminEndpoint() throws Exception {
		String accessToken = jwtTokenUtil.generateAccessToken("admin");

		mockMvc.perform(get("/api/posts/{id}/reactions/amount", -1)
				.header("Authorization", "Bearer " + accessToken))
				.andExpect(status().isNotFound());
	}
}
