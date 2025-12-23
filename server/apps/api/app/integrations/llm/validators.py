from apps.api.app.integrations.llm.base import IdeaScoreOutput


def validate_idea_score(data: str) -> IdeaScoreOutput:
    return IdeaScoreOutput.model_validate_json(data)
