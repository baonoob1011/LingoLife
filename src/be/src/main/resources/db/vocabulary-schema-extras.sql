-- Extend the legacy vocabulary check to the values used by the current PartOfSpeech enum.
-- Preserve legacy PHRASE rows if an older database contains them.
DO $$
DECLARE
    existing_definition text;
BEGIN
    SELECT pg_get_constraintdef(oid) INTO existing_definition
    FROM pg_constraint
    WHERE conrelid = 'vocabulary_terms'::regclass
      AND conname = 'vocabulary_terms_part_of_speech_check';

    IF existing_definition IS NULL
       OR existing_definition NOT LIKE '%NOUN_PHRASE%'
       OR existing_definition NOT LIKE '%VERB_PHRASE%' THEN
        ALTER TABLE vocabulary_terms
            DROP CONSTRAINT IF EXISTS vocabulary_terms_part_of_speech_check;
        ALTER TABLE vocabulary_terms
            ADD CONSTRAINT vocabulary_terms_part_of_speech_check
            CHECK (part_of_speech IS NULL OR part_of_speech IN (
                'NOUN', 'NOUN_PHRASE', 'VERB', 'VERB_PHRASE', 'ADJECTIVE',
                'ADVERB', 'PRONOUN', 'PREPOSITION', 'CONJUNCTION',
                'INTERJECTION', 'DETERMINER', 'AUXILIARY', 'PHRASE', 'OTHER'
            ));
    END IF;
END
$$@@
