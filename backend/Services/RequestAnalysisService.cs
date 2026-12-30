using System.Globalization;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Options;
using ProjectAnalyser.Api.Models;

namespace ProjectAnalyser.Api.Services;

public sealed class RequestAnalysisService
{
    private const string UnclearChecklistExplanation =
        "The request mentions this decision, but more detail is needed before development can start.";

    private const string MissingChecklistExplanation =
        "No supporting detail for this required decision was found in the original request.";

    private readonly IReadOnlyList<ChecklistRule> _requiredDecisions;
    private readonly EvidenceVerificationService _evidenceVerificationService;

    private static readonly Regex RequirementSignalPattern = CreateRegex(
        @"\b(?:need(?:s|ed)?|require(?:s|d)?|must|should|want(?:s|ed)?|would like|looking for|plan to|expect(?:s|ed)?|requested|include(?:s|d)?|add|build|create|develop|deliver|provide|implement|support|offer|in scope|scope includes|is required|are required|will have|has to|have to)\b|(?:deliverables?|features?)\s*:");

    private static readonly Regex UncertaintyPattern = CreateRegex(
        @"(?<!\d(?:st|nd|rd|th)?\s)\bmay\b(?!\s+\d)|\b(?:maybe|might|could|possibly|perhaps|consider|optional|if possible|not sure|unsure|tbd|to be determined|as soon as possible|asap|soon)\b|[?]");

    private static readonly Regex NegationBeforePattern = CreateRegex(
        @"\b(?:no|not(?!\s+(?:sure|certain)\b)|never|won't|will not|shouldn't|should not|don't|do not|doesn't|does not|isn't|is not|can't|cannot|without)\b[^,;.!?]{0,40}$");

    private static readonly Regex NegationAfterPattern = CreateRegex(
        @"^[^,;.!?]{0,40}\b(?:not required|not needed|isn't required|is not required|isn't needed|is not needed|not included|not wanted|not necessary|(?:should|must|will|need)\s+not\s+be\s+(?:included|added|required|needed)|(?:shouldn't|won't|will not)\s+(?:be\s+)?(?:included|added|required|needed)|out of scope)\b");

    private static readonly Regex NegatedListPattern = CreateRegex(
        @"\b(?:without|(?:do not|don't|won't|will not)\s+(?:need|want|include))\s+(?:(?:a|an|any)\s+)?(?:(?:login|authentication|auth|payments?|search|notifications?|analytics|dashboards?|admin panel)\s*(?:,\s*(?:or\s+|and\s+)?|\bor\b\s*|\bnor\b\s*|\band\b\s*))+$");

    private static readonly Regex DeliveryCommitmentPattern = CreateRegex(
        @"\b(?:deliver(?:y|ed)?|deadline|due|launch|go[- ]live)\b");

    private static readonly Regex MoneyPattern = CreateRegex(
        @"(?:[$€£₹]|\bRs\.?|\bINR)\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:k|lakhs?|crores?)\b)?|\b\d[\d,]*(?:\.\d+)?\s?(?:usd|eur|gbp|inr|dollars?|euros?|pounds?|rupees?|lakhs?|crores?)\b");

    private static readonly Regex ExplicitDatePattern = CreateRegex(
        @"\b(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:,\s*\d{4})?|\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:\s+\d{4})?)\b");

    private static readonly Regex RelativeDatePattern = CreateRegex(
        @"\b(?:today|tomorrow|next\s+(?:week|month|year|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)|this\s+(?:week|month|year)|within\s+\d+\s+(?:business\s+)?(?:days?|weeks?|months?)|in\s+\d+\s+(?:business\s+)?(?:days?|weeks?|months?)|by\s+(?:(?:the\s+)?end\s+of\s+)?(?:next\s+)?(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|week|month|year)|by\s+(?:the\s+)?end\s+of\s+(?:the\s+)?(?:week|month|year))\b");

    private static readonly Regex PartialDatePattern = CreateRegex(
        @"\b(?:next\s+(?:week|month|year|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)|this\s+(?:week|month|year)|by\s+(?:(?:the\s+)?end\s+of\s+)?(?:next\s+)?(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|week|month|year)|by\s+(?:the\s+)?end\s+of\s+(?:the\s+)?(?:week|month|year))\b");

    private static readonly Regex DeadlineMentionPattern = CreateRegex(
        @"\b(?:deadline|due\s+date|timeline|schedule)\b");

    private static readonly Regex NumericDateContextPattern = CreateRegex(
        @"\b(?:date|deadline|due|by|before|until|on|launch|deliver|finish|complete|start|begin|kickoff|schedule)\b");

    private static readonly Regex ConstraintLabelPattern = CreateRegex(
        @"\b(?:budget|technology requirements?|tech stack|technology stack|platform restrictions?|platform requirements?|performance requirements?|design restrictions?|design requirements?|design guidelines?|limited resources?|resource constraints?)\b");

    private static readonly Regex CompleteCalendarDatePattern = CreateRegex(
        @"(?:\b\d{4}-\d{1,2}-\d{1,2}\b|\b\d{1,2}[/-]\d{1,2}[/-]\d{4}\b|\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}\b|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}\b)");

    private static readonly Regex ResponsibilityPattern = CreateRegex(
        @"(?<role>\b(?:client|customer|developer|development team|team|we|third[- ]party(?: provider)?)\b)\s+(?<assignment>will\s+(?:be\s+)?(?:responsible\s+for|in\s+charge\s+of|provide|handle|deliver|manage|supply|own|coordinate|complete|create|implement)|is\s+(?:responsible\s+for|in\s+charge\s+of)|are\s+(?:responsible\s+for|in\s+charge\s+of)|(?:provides?|handles?|delivers?|manages?|supplies?|owns?|coordinates?|completes?|creates?|implements?))\s*(?<action>[^.!?;\r\n]*?)(?=,\s*(?:while|whereas|and\s+(?:the\s+)?(?:client|customer|developer|team|we)\b)|[.!?;\r\n]|$)");

    private static readonly Regex VagueResponsibilityPattern = CreateRegex(
        @"\b(?:everything|whatever|as needed|tbd|to be determined|to be decided|various tasks)\b");

    private static readonly IReadOnlyList<KeywordRule> DeliverableRules =
    [
        new(CreateRegex(@"\bweb\s*sites?\b|\bwebsites?\b"), "Website deliverable"),
        new(CreateRegex(@"\bmobile\s+(?:applications?|apps?)\b"), "Mobile application deliverable"),
        new(CreateRegex(@"(?<!\bmobile\s+)\b(?:app|application)s?\b"), "Application deliverable"),
        new(CreateRegex(@"\bdashboards?\b"), "Dashboard deliverable"),
        new(CreateRegex(@"\breports?\b"), "Report deliverable"),
        new(CreateRegex(@"\bdocumentation\b|\bdocs?\b"), "Documentation deliverable"),
        new(CreateRegex(@"\bprototypes?\b"), "Prototype deliverable")
    ];

    private static readonly IReadOnlyList<KeywordRule> FeatureRules =
    [
        new(CreateRegex(@"\blog[- ]?in\b|\bsign[- ]?(?:in|up)\b"), "Login feature"),
        new(CreateRegex(@"\bauthentication\b|\bauth\b"), "Authentication feature"),
        new(CreateRegex(@"\bpayments?\b|\bpayment processing\b"), "Payment feature"),
        new(CreateRegex(@"\bsearch(?: functionality| feature)?\b"), "Search feature"),
        new(CreateRegex(@"\bnotifications?\b"), "Notifications feature"),
        new(CreateRegex(@"\badmin(?:istrator)? panel\b|\badmin dashboard\b"), "Admin panel feature"),
        new(CreateRegex(@"\banalytics\b"), "Analytics feature")
    ];

    private static readonly IReadOnlyList<KeywordRule> ConstraintRules =
    [
        new(
            CreateRegex(@"\bbudget\b"),
            "Budget constraint",
            MoneyPattern),
        new(
            CreateRegex(@"\btechnology requirements?\b|\btech stack\b|\btechnology stack\b|\bframework requirement\b"),
            "Technology requirement",
            CreateRegex(@"\b(?:React|Angular|Vue|Svelte|\.NET|ASP\.NET|C#|Java|Python|Node(?:\.js)?|TypeScript|JavaScript|PostgreSQL|MySQL|MongoDB|AWS|Azure|GCP)\b")),
        new(
            CreateRegex(@"\bplatform restrictions?\b|\bplatform requirements?\b|\b(?:iOS|Android|Windows|macOS|Linux)\b|\bweb[- ]only\b|\bmobile[- ]only\b|\b(?:mobile|desktop) platform\b"),
            "Platform restriction",
            CreateRegex(@"\b(?:iOS|Android|Windows|macOS|Linux|web[- ]only|mobile[- ]only|desktop[- ]only|mobile[- ]first)\b")),
        new(
            CreateRegex(@"\bperformance requirements?\b|\bperformance\b|\bresponse time\b|\bload time\b|\blatency\b|\bthroughput\b"),
            "Performance requirement",
            CreateRegex(@"\b\d+(?:\.\d+)?\s*(?:ms|milliseconds?|seconds?|secs?|requests?\s+per\s+second|rps|users?)\b")),
        new(
            CreateRegex(@"\bdesign restrictions?\b|\bdesign requirements?\b|\bdesign guidelines?\b|\bdesign system\b|\bbrand guidelines\b|\bcolou?rs? palette\b|\bvisual style\b"),
            "Design restriction",
            CreateRegex(@"\b(?:minimal(?:ist)?|dark|light|accessible|brand(?:ed)?|specific\s+colou?rs?|colou?rs?\s+(?:palette|scheme)|design system|brand guidelines)\b")),
        new(
            CreateRegex(@"\blimited resources?\b|\bresource constraints?\b|\bteam size\b|\bavailable resources?\b"),
            "Resource constraint",
            CreateRegex(@"\b\d+\s+(?:developers?|engineers?|designers?|people|team members?|hours?|days?|weeks?)\b"))
    ];

    private static readonly Regex TechnologyUsePattern = CreateRegex(
        @"\b(?:must|should|need(?:s)?\s+to\s+use|need(?:s)?\s+to|use|using|built\s+with|built\s+on|could\s+use|might\s+use|may\s+use|consider\s+using)\s+(?:the\s+)?(?:React|Angular|Vue|Svelte|\.NET|ASP\.NET|C#|Java|Python|Node(?:\.js)?|TypeScript|JavaScript|PostgreSQL|MySQL|MongoDB|AWS|Azure|GCP)\b");

    private static readonly Regex DetailAfterTechnologyPattern = CreateRegex(
        @"\b(?:React|Angular|Vue|Svelte|\.NET|ASP\.NET|C#|Java|Python|Node(?:\.js)?|TypeScript|JavaScript|PostgreSQL|MySQL|MongoDB|AWS|Azure|GCP)\b");

    public RequestAnalysisService(
        IOptions<RequestAnalysisOptions> options,
        EvidenceVerificationService evidenceVerificationService)
    {
        ArgumentNullException.ThrowIfNull(options);
        ArgumentNullException.ThrowIfNull(evidenceVerificationService);

        _evidenceVerificationService = evidenceVerificationService;
        _requiredDecisions = options.Value.RequiredDecisions
            .Select(CreateChecklistRule)
            .ToArray();

        if (_requiredDecisions.Count == 0)
        {
            throw new InvalidOperationException(
                "Configure at least one decision in Analysis:RequiredDecisions.");
        }

        var categoriesWithoutDecisions = Enum.GetValues<AnalysisCategory>()
            .Where(category => _requiredDecisions.All(rule => rule.Category != category))
            .ToArray();
        if (categoriesWithoutDecisions.Length > 0)
        {
            var categoryNames = string.Join(", ", categoriesWithoutDecisions);
            throw new InvalidOperationException(
                $"Configure at least one required decision for each analysis category. Missing: {categoryNames}.");
        }
    }

    public AnalysisResponse Analyze(string originalRequest)
    {
        ArgumentNullException.ThrowIfNull(originalRequest);

        var points = new List<AnalysisPoint>();
        points.AddRange(ExtractDeliverables(originalRequest));
        points.AddRange(ExtractFeatures(originalRequest));
        points.AddRange(ExtractDates(originalRequest));
        points.AddRange(ExtractConstraints(originalRequest));
        points.AddRange(ExtractResponsibilities(originalRequest));
        ApplyRequiredDecisionChecklist(originalRequest, points);

        FlagConflicts(originalRequest, points, AnalysisCategory.Dates);
        FlagConflicts(originalRequest, points, AnalysisCategory.Constraints);

        var hasRequest = !string.IsNullOrWhiteSpace(originalRequest);
        var verifiedPoints = _evidenceVerificationService.Verify(originalRequest, points);

        return new AnalysisResponse
        {
            OriginalRequest = originalRequest,
            AnalysisPoints = verifiedPoints.ToList(),
            Summary = hasRequest ? BuildSummary(verifiedPoints) : null,
            Success = hasRequest
        };
    }

    private static IEnumerable<AnalysisPoint> ExtractDeliverables(string request) =>
        ExtractKeywordFindings(request, AnalysisCategory.Deliverables, DeliverableRules);

    private static IEnumerable<AnalysisPoint> ExtractFeatures(string request) =>
        ExtractKeywordFindings(request, AnalysisCategory.Features, FeatureRules);

    private static IEnumerable<AnalysisPoint> ExtractConstraints(string request)
    {
        var findings = ExtractKeywordFindings(request, AnalysisCategory.Constraints, ConstraintRules).ToList();

        foreach (Match match in TechnologyUsePattern.Matches(request))
        {
            var evidence = GetEvidenceQuote(request, match);
            if (IsNegated(request, match))
            {
                continue;
            }

            var detailIsPresent = DetailAfterTechnologyPattern.IsMatch(match.Value);
            findings.Add(CreateFinding(
                AnalysisCategory.Constraints,
                "Technology requirement",
                evidence,
                detailIsPresent && !HasUncertainty(evidence)
                    ? AnalysisStatus.Confirmed
                    : AnalysisStatus.Unclear,
                detailIsPresent && !HasUncertainty(evidence)
                    ? "The request explicitly names a technology requirement."
                    : "The request mentions a technology choice, but it is tentative or lacks a clear technology detail."));
        }

        return RemoveDuplicates(findings);
    }

    private static IEnumerable<AnalysisPoint> ExtractKeywordFindings(
        string request,
        AnalysisCategory category,
        IEnumerable<KeywordRule> rules)
    {
        var findings = new List<AnalysisPoint>();
        var ruledOut = new HashSet<string>();

        foreach (var rule in rules)
        {
            foreach (Match match in rule.Pattern.Matches(request))
            {
                var evidence = GetEvidenceQuote(request, match);
                var hasUncertainty = HasUncertainty(evidence);

                var hasExplicitConstraintLabel = category == AnalysisCategory.Constraints
                    && ConstraintLabelPattern.IsMatch(evidence);
                if (IsNegated(request, match))
                {
                    ruledOut.Add(rule.Description);
                    continue;
                }

                if (!RequirementSignalPattern.IsMatch(evidence)
                    && !hasUncertainty
                    && !hasExplicitConstraintLabel)
                {
                    continue;
                }

                var hasRequiredDetail = rule.DetailPattern is null || rule.DetailPattern.IsMatch(evidence);
                var status = hasUncertainty || !hasRequiredDetail
                    ? AnalysisStatus.Unclear
                    : AnalysisStatus.Confirmed;
                var explanation = status == AnalysisStatus.Confirmed
                    ? $"The request directly states this {category.ToString().ToLowerInvariant()} requirement."
                    : hasUncertainty
                        ? "The request mentions this item tentatively or ambiguously."
                        : $"The request mentions {rule.Description.ToLowerInvariant()}, but does not provide enough detail to make it specific.";

                findings.Add(CreateFinding(category, rule.Description, evidence, status, explanation));
            }
        }

        return RemoveDuplicates(findings).Select(finding => ruledOut.Contains(finding.Description)
            ? CreateFinding(
                category,
                finding.Description,
                finding.EvidenceQuote,
                AnalysisStatus.Unclear,
                "The request both asks for and rules out this item. Confirm which is correct.")
            : finding);
    }

    private static IEnumerable<AnalysisPoint> ExtractDates(string request)
    {
        var findings = new List<AnalysisPoint>();
        var matchedEvidence = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        AddDateMatches(ExplicitDatePattern.Matches(request), false);
        AddDateMatches(RelativeDatePattern.Matches(request), true);

        foreach (Match match in DeadlineMentionPattern.Matches(request))
        {
            if (IsNegated(request, match))
            {
                continue;
            }

            var evidence = GetEvidenceQuote(request, match);
            if (matchedEvidence.Contains(evidence))
            {
                continue;
            }

            matchedEvidence.Add(evidence);
            findings.Add(CreateFinding(
                AnalysisCategory.Dates,
                "Deadline or schedule mentioned without a specific date",
                evidence,
                AnalysisStatus.Unclear,
                "A deadline or schedule is mentioned, but no specific date or timeframe is provided."));
        }

        return RemoveDuplicates(findings);

        void AddDateMatches(MatchCollection matches, bool isRelative)
        {
            foreach (Match match in matches)
            {
                if (match.Index > 0
                    && char.IsDigit(match.Value[0])
                    && !NumericDateContextPattern.IsMatch(GetEvidenceQuote(request, match)))
                {
                    continue;
                }

                if (IsNegated(request, match))
                {
                    continue;
                }

                var evidence = GetEvidenceQuote(request, match);
                var ambiguous = HasUncertainty(evidence)
                    || (isRelative && PartialDatePattern.IsMatch(match.Value))
                    || (!isRelative && !CompleteCalendarDatePattern.IsMatch(match.Value));
                var status = ambiguous ? AnalysisStatus.Unclear : AnalysisStatus.Confirmed;
                var explanation = ambiguous
                    ? "The request mentions a date or timeframe, but it is tentative or does not identify a precise target."
                    : "The request explicitly states this date or timeframe.";

                matchedEvidence.Add(evidence);
                findings.Add(CreateFinding(
                    AnalysisCategory.Dates,
                    $"Date or timeframe: {match.Value.Trim()}",
                    evidence,
                    status,
                    explanation));
            }
        }
    }

    private static IEnumerable<AnalysisPoint> ExtractResponsibilities(string request)
    {
        var findings = new List<AnalysisPoint>();

        foreach (Match match in ResponsibilityPattern.Matches(request))
        {
            if (IsNegated(request, match))
            {
                continue;
            }

            var evidence = GetEvidenceQuote(request, match);
            var role = match.Groups["role"].Value.Trim();
            var assignment = match.Groups["assignment"].Value.Trim();
            var action = match.Groups["action"].Value.Trim().TrimEnd(',', ':');
            var hasAction = !string.IsNullOrWhiteSpace(action);
            var isUnclear = HasUncertainty(evidence)
                || !hasAction
                || VagueResponsibilityPattern.IsMatch(action);
            var status = isUnclear ? AnalysisStatus.Unclear : AnalysisStatus.Confirmed;
            var description = hasAction
                ? $"{role} — {assignment} {action}"
                : $"{role} — {assignment}";
            var explanation = isUnclear
                ? "The request assigns or discusses responsibility, but the owner or scope of the work is not fully clear."
                : "The request explicitly assigns this responsibility.";

            findings.Add(CreateFinding(
                AnalysisCategory.Responsibilities,
                description,
                evidence,
                status,
                explanation));
        }

        return RemoveDuplicates(findings);
    }

    private void ApplyRequiredDecisionChecklist(string request, List<AnalysisPoint> points)
    {
        foreach (var decision in _requiredDecisions)
        {
            var hasClassifiedEvidence = points.Any(point =>
                point.Category == decision.Category
                && point.EvidenceQuote is not null
                && decision.EvidencePattern.IsMatch(point.EvidenceQuote));
            if (hasClassifiedEvidence)
            {
                continue;
            }

            var evidenceMatch = decision.EvidencePattern.Match(request);
            var hasEvidence = evidenceMatch.Success && !IsNegated(request, evidenceMatch);
            var evidence = hasEvidence ? GetEvidenceQuote(request, evidenceMatch) : null;
            points.Add(CreateFinding(
                decision.Category,
                decision.Description,
                evidence,
                hasEvidence ? AnalysisStatus.Unclear : AnalysisStatus.Missing,
                hasEvidence ? UnclearChecklistExplanation : MissingChecklistExplanation));
        }
    }

    private static ChecklistRule CreateChecklistRule(RequiredDecision decision)
    {
        if (!Enum.TryParse<AnalysisCategory>(decision.Category, ignoreCase: true, out var category))
        {
            throw new InvalidOperationException(
                $"Unknown analysis category '{decision.Category}' in Analysis:RequiredDecisions.");
        }

        if (string.IsNullOrWhiteSpace(decision.Description))
        {
            throw new InvalidOperationException(
                $"A description is required for the '{decision.Category}' checklist decision.");
        }

        if (string.IsNullOrWhiteSpace(decision.EvidencePattern))
        {
            throw new InvalidOperationException(
                $"An evidence pattern is required for the '{decision.Description}' checklist decision.");
        }

        return new ChecklistRule(
            category,
            decision.Description,
            CreateRegex(decision.EvidencePattern));
    }

    // Two different delivery dates or budget amounts cannot both be confirmed.
    private static void FlagConflicts(string request, List<AnalysisPoint> points, AnalysisCategory category)
    {
        var isDate = category == AnalysisCategory.Dates;
        var sentences = Regex.Split(request, @"(?<=[.!?])\s+|[\r\n]+")
            .Where(sentence => isDate
                ? DeliveryCommitmentPattern.IsMatch(sentence)
                : sentence.Contains("budget", StringComparison.OrdinalIgnoreCase));
        var values = sentences
            .SelectMany(sentence => (isDate ? CompleteCalendarDatePattern : MoneyPattern).Matches(sentence))
            .Select(match => isDate ? NormalizeDate(match.Value) : match.Value.Replace(" ", "").ToLowerInvariant())
            .Distinct()
            .Count();
        if (values < 2)
        {
            return;
        }

        for (var index = 0; index < points.Count; index++)
        {
            var point = points[index];
            var affected = point.Category == category
                && point.Status == AnalysisStatus.Confirmed
                && (isDate
                    ? DeliveryCommitmentPattern.IsMatch(point.EvidenceQuote ?? string.Empty)
                    : point.Description == "Budget constraint");
            if (affected)
            {
                points[index] = CreateFinding(
                    category,
                    point.Description,
                    point.EvidenceQuote,
                    AnalysisStatus.Unclear,
                    isDate
                        ? "The request gives different delivery dates. Confirm which one applies."
                        : "The request gives different budget amounts. Confirm which one applies.");
            }
        }
    }

    private static string NormalizeDate(string value)
    {
        var cleaned = Regex.Replace(value, @"(?<=\d)(?:st|nd|rd|th)", string.Empty, RegexOptions.IgnoreCase);
        return DateTime.TryParse(cleaned, CultureInfo.InvariantCulture, DateTimeStyles.None, out var date)
            ? date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)
            : cleaned.ToLowerInvariant();
    }

    private static IEnumerable<AnalysisPoint> RemoveDuplicates(IEnumerable<AnalysisPoint> findings)
    {
        var indices = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        var uniqueFindings = new List<AnalysisPoint>();

        foreach (var finding in findings)
        {
            var key = $"{finding.Category}:{finding.Description}";
            if (!indices.TryGetValue(key, out var index))
            {
                indices.Add(key, uniqueFindings.Count);
                uniqueFindings.Add(finding);
                continue;
            }

            if (GetStatusPriority(finding.Status) > GetStatusPriority(uniqueFindings[index].Status))
            {
                uniqueFindings[index] = finding;
            }
        }

        return uniqueFindings;
    }

    private static int GetStatusPriority(AnalysisStatus status) => status switch
    {
        AnalysisStatus.Confirmed => 2,
        AnalysisStatus.Unclear => 1,
        AnalysisStatus.Missing => 0,
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, null)
    };

    private static AnalysisPoint CreateFinding(
        AnalysisCategory category,
        string description,
        string? evidence,
        AnalysisStatus status,
        string explanation) =>
        new()
        {
            Id = Guid.NewGuid(),
            Category = category,
            Description = description,
            Status = status,
            EvidenceQuote = evidence,
            Explanation = explanation
        };

    private static bool HasUncertainty(string evidence) =>
        UncertaintyPattern.IsMatch(evidence);

    private static bool IsNegated(string request, Match match)
    {
        var beforeStart = Math.Max(0, match.Index - 45);
        var before = request[beforeStart..match.Index].Replace('’', '\'');
        var afterEnd = Math.Min(request.Length, match.Index + match.Length + 45);
        var after = request[(match.Index + match.Length)..afterEnd].Replace('’', '\'');

        return NegationBeforePattern.IsMatch(before)
            || NegatedListPattern.IsMatch(before)
            || NegationAfterPattern.IsMatch(after);
    }

    private static string GetEvidenceQuote(string request, Match match)
    {
        var start = match.Index;
        while (start > 0 && !IsSentenceBoundary(request[start - 1]))
        {
            start--;
        }

        var end = match.Index + match.Length;
        while (end < request.Length && !IsSentenceBoundary(request[end]))
        {
            end++;
        }

        if (end < request.Length && request[end] is '.' or '!' or '?')
        {
            end++;
        }

        return request[start..end].Trim();
    }

    private static bool IsSentenceBoundary(char character) =>
        character is '.' or '!' or '?' or '\r' or '\n';

    private static string BuildSummary(IReadOnlyCollection<AnalysisPoint> points)
    {
        var extractedCount = points.Count(point => point.Status != AnalysisStatus.Missing);
        var missingCount = points.Count(point => point.Status == AnalysisStatus.Missing);
        var coveredCategories = points
            .Where(point => point.Status != AnalysisStatus.Missing)
            .Select(point => point.Category)
            .Distinct()
            .Count();

        return $"Identified {extractedCount} confirmed or unclear item(s) across {coveredCategories} of 5 categories. {missingCount} required decision(s) need input.";
    }

    private static Regex CreateRegex(string pattern) =>
        new(pattern, RegexOptions.IgnoreCase | RegexOptions.CultureInvariant | RegexOptions.Compiled);

    private sealed record ChecklistRule(
        AnalysisCategory Category,
        string Description,
        Regex EvidencePattern);

    private sealed record KeywordRule(Regex Pattern, string Description, Regex? DetailPattern = null);
}
