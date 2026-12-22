package com.lingolife.backend;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.lingolife.backend.ride.dto.request.Turn;
import com.lingolife.backend.ride.service.TaxiService;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class TaxiTest {
  @Autowired TaxiService service;
  @Autowired MockMvc mvc;

  @Test
  void api() throws Exception {
    mvc.perform(post("/api/taxi/session").header("X-Maple", "1"))
        .andExpect(status().isOk())
        .andExpect(
            org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath(
                    "$.ride.phase")
                .value("IDLE"));
    mvc.perform(
            post("/api/taxi/turn")
                .header("X-Maple", "1")
                .contentType("application/json")
                .content("{}"))
        .andExpect(status().isBadRequest());
  }

  @Test
  void route() {
    var id = service.create();
    service.turn(id, new Turn(0, "HAIL", "cafe", "A1", 0, ""));
    service.turn(id, new Turn(1, "BOARD", "", "A1", 0, ""));
    assertEquals(
        "CLARIFY",
        service
            .turn(id, new Turn(2, "SAY", "Take me to the airport", "A1", 0, ""))
            .ride()
            .action());
    service.turn(id, new Turn(3, "SAY", "Take me to school", "A1", 0, ""));
    service.turn(id, new Turn(4, "SAY", "yes", "A1", 0, ""));
    service.turn(id, new Turn(5, "SAY", "Actually, library instead", "A1", 4, ""));
    assertEquals(
        "library", service.turn(id, new Turn(6, "SAY", "yes", "A1", 5, "")).ride().target());
    var fare = service.turn(id, new Turn(7, "ARRIVE", "library", "A1", 35, "")).ride().fare();
    var paid = new Turn(8, "SAY", "card", "A1", 35, "");
    assertEquals(10000 - fare, service.turn(id, paid).wallet());
    assertThrows(ResponseStatusException.class, () -> service.turn(id, paid));
    service.turn(id, new Turn(9, "EXIT", "", "A1", 35, ""));
    assertEquals(40, service.get(id).xp());
  }

  @Test
  void layering() {
    var classes = new ClassFileImporter().importPackages("com.lingolife.backend");
    noClasses()
        .that()
        .resideInAPackage("..controller..")
        .should()
        .dependOnClassesThat()
        .resideInAnyPackage("..repository..", "..entity..", "..mapper..")
        .check(classes);
    noClasses()
        .that()
        .resideInAPackage("..service..")
        .should()
        .dependOnClassesThat()
        .resideInAPackage("..controller..")
        .check(classes);
    noClasses()
        .that()
        .resideInAPackage("..repository..")
        .should()
        .dependOnClassesThat()
        .resideInAnyPackage("..controller..", "..service..")
        .check(classes);
    noClasses()
        .that()
        .resideInAPackage("..dto.response..")
        .should()
        .dependOnClassesThat()
        .resideInAPackage("..entity..")
        .check(classes);
  }
}
