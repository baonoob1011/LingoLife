package com.lingolife.backend.learning.repository;

import com.lingolife.backend.learning.entity.NpcLearningFeedback;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NpcLearningFeedbackRepository extends JpaRepository<NpcLearningFeedback, Long> {
  List<NpcLearningFeedback> findByLearningSessionIdOrderByCreatedAtAsc(Long learningSessionId);
}
