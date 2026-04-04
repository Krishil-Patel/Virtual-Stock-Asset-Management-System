package com.treasurylens.league;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("local")
class LeagueApiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void createJoinAndLeaderboard() throws Exception {
        String email1 = "league-test-1-" + System.nanoTime() + "@treasurylens.test";
        String email2 = "league-test-2-" + System.nanoTime() + "@treasurylens.test";

        register(email1, "User One");
        register(email2, "User Two");

        String token1 = devToken(email1);
        String token2 = devToken(email2);

        MvcResult create =
                mockMvc.perform(
                                post("/api/v1/leagues")
                                        .header("Authorization", "Bearer " + token1)
                                        .contentType(MediaType.APPLICATION_JSON)
                                        .content(
                                                """
                                                {
                                                  "name": "Test League",
                                                  "description": "Integration",
                                                  "startingBalance": 100000,
                                                  "baseCurrency": "USD"
                                                }
                                                """))
                        .andExpect(status().isCreated())
                        .andReturn();

        JsonNode created = objectMapper.readTree(create.getResponse().getContentAsString());
        long leagueId = created.get("id").asLong();
        String inviteCode = created.get("inviteCode").asText();
        assertThat(inviteCode).hasSize(8);

        mockMvc.perform(
                        post("/api/v1/leagues/join")
                                .header("Authorization", "Bearer " + token2)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"inviteCode\": \"" + inviteCode + "\"}"))
                .andExpect(status().isOk());

        MvcResult leaderboard =
                mockMvc.perform(
                                get("/api/v1/leagues/" + leagueId + "/leaderboard")
                                        .header("Authorization", "Bearer " + token1))
                        .andExpect(status().isOk())
                        .andReturn();

        JsonNode page = objectMapper.readTree(leaderboard.getResponse().getContentAsString());
        assertThat(page.get("totalElements").asInt()).isEqualTo(2);
        assertThat(page.get("content").isArray()).isTrue();
    }

    @Test
    void deleteLeagueOnlyByOwner() throws Exception {
        String email1 = "league-del-owner-" + System.nanoTime() + "@treasurylens.test";
        String email2 = "league-del-member-" + System.nanoTime() + "@treasurylens.test";

        register(email1, "Owner");
        register(email2, "Member");

        String token1 = devToken(email1);
        String token2 = devToken(email2);

        MvcResult create =
                mockMvc.perform(
                                post("/api/v1/leagues")
                                        .header("Authorization", "Bearer " + token1)
                                        .contentType(MediaType.APPLICATION_JSON)
                                        .content(
                                                """
                                                {
                                                  "name": "Delete Me League",
                                                  "startingBalance": 50000,
                                                  "baseCurrency": "USD"
                                                }
                                                """))
                        .andExpect(status().isCreated())
                        .andReturn();

        long leagueId = objectMapper.readTree(create.getResponse().getContentAsString()).get("id").asLong();
        String inviteCode =
                objectMapper.readTree(create.getResponse().getContentAsString()).get("inviteCode").asText();

        mockMvc.perform(
                        post("/api/v1/leagues/join")
                                .header("Authorization", "Bearer " + token2)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"inviteCode\": \"" + inviteCode + "\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(
                        delete("/api/v1/leagues/" + leagueId).header("Authorization", "Bearer " + token2))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/v1/leagues/" + leagueId).header("Authorization", "Bearer " + token1))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/v1/leagues/" + leagueId).header("Authorization", "Bearer " + token1))
                .andExpect(status().isNotFound());
    }

    private void register(String email, String fullName) throws Exception {
        mockMvc.perform(
                        post("/api/v1/auth/register")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        "{\"email\":\""
                                                + email
                                                + "\",\"fullName\":\""
                                                + fullName
                                                + "\"}"))
                .andExpect(status().isCreated());
    }

    private String devToken(String email) throws Exception {
        MvcResult r =
                mockMvc.perform(
                                post("/api/v1/auth/dev-token")
                                        .contentType(MediaType.APPLICATION_JSON)
                                        .content("{\"email\":\"" + email + "\"}"))
                        .andExpect(status().isOk())
                        .andReturn();
        JsonNode json = objectMapper.readTree(r.getResponse().getContentAsString());
        return json.get("accessToken").asText();
    }
}
