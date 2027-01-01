"""Deterministic extraction of interview constraints, independent of the LLM."""
import re
import json

WORDS = {}
for line in [
    "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty",
    "ek do teen char paanch chhe saat aath nau das gyarah barah terah chaudah pandrah solah satrah atharah unnis bees",
    "एक दो तीन चार पांच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस"
]:
    WORDS.update({w:i for i,w in enumerate(line.split(),1)})
WORDS.update(dict(chaar=4,panch=5,che=6,chhah=6,aat=8,few=3,couple=2,thirty=30,forty=40,sixty=60))
NUM = r"(?<!\w)(\d+|" + "|".join(WORDS) + r")(?![a-z])"
Q = r"(?:questions?|ques|qsns?|qs?|sawaal|saval|sawal|प्रश्न|सवाल)"
TIME = r"\s*(minutes?|mins?|m|मिनट|hours?|hrs?|ghante?)\b"

def number(s):
    return int(s) if s.isdecimal() else WORDS[s]

def extract(text, stage):
    s = text.lower().strip()
    s = re.sub(r"(\d+)-(minute|hour)\b",r"\1 \2",s)
    s = re.sub(r"twenty[- ](one|two|three|four|five|six|seven|eight|nine)\b",lambda m:str(20+WORDS[m[1]]),s)
    s = re.sub(r"\b(thirty|forty|fifty)[- ](one|two|three|four|five|six|seven|eight|nine)\b",
               lambda m: str({"thirty":30,"forty":40,"fifty":50}[m[1]]+WORDS[m[2]]),s)
    s = re.sub(r"\b(?:half (?:an? )?hour|aadha ghanta)\b","30 minutes",s)
    s = re.sub(r"\b(\d+) (?:hours?|hrs?|ghante?) (?:and |aur )?(\d+) (?:minutes?|mins?)\b",
               lambda m: str(int(m[1])*60+int(m[2]))+" minutes",s)
    s = re.sub(r"\b\d+\s+(?:nahi|nhi)\s*,?\s*(?=\d+)","",s)
    timing = re.search(NUM+TIME,s)
    minutes = number(timing[1])*(60 if timing[2].startswith(('h','g')) else 1) if timing else None
    rest = re.sub(NUM+TIME,' ',s)
    rest = re.sub(r"\b\d+(?:[-–]\d+)?\+?\s*(?:years?|yrs?|saal)\b"," ",rest)
    count = re.search(NUM+r"\s*"+Q+r"(?!\w)",rest)
    if not count:
        count = re.search(NUM+r"\s+(?:[\w-]+\s+){0,3}?"+Q+r"(?!\w)",rest)
    if not count:
        count = re.search(Q+r"\s*(?:=|:|ho|of|rakho)?\s*"+NUM,rest)
    if not count and stage=='count':
        count = re.search(NUM,rest)
    n = number(count[1]) if count else None
    if stage in ("role","count"):
        from engine.brief import mix
        modes = mix(s)
        if modes and not re.search(r"\b(?:including|include|among|of which|jisme|isme)\b",s):
            n = len(modes)
        elif modes and not re.search(NUM+r"\s+(?:total )?"+Q+r"\b",s):
            n = len(modes)
    kind = 'repo' if re.search(r'github|repo(?:sitory)?\b',s) else 'code' if re.search(r'\b(dsa|coding|compiler|code editor|leetcode|algorithm|programming challenge|कोडिंग)\b',s) else 'voice'
    if re.search(r'(without|no|nahi|bina)\s+(?:a )?(?:coding|compiler|dsa)|compiler nahi',s):
        kind='voice'
    role=''
    if stage=='role':
        role=re.sub(r'^(?:(?:i (?:want|need)(?: to hire)?|we are hiring|hiring|create|make|mujhe|hire|for|an?|interview|for the role of|position)\s+)+','',s)
        match=re.search(r'\bfor (?:an? )?([a-z+#. /-]+(?:engineer|developer|analyst|designer|manager|intern|scientist|specialist|executive|architect|lead))',s)
        role=match[1] if match else re.split(r',|;|\n|(?:\s+)(?:with|ke liye|ka interview|ki hiring|interview|basic|including|followed by)\b|'+NUM+r'\s+(?=min|question|sawal|qsn|dsa|coding|technical)',role)[0]
        role=re.sub(r'^(?:the role of|role of|position of|the position of)\s+','',role)
        role=re.split(r'\s+'+NUM+r'\s+(?=(?:[\w-]+\s+){0,3}?'+Q+r'\b)',role)[0].strip(' .:-')
        role=re.sub(r'\s+'+NUM+r'$','',role).strip() if n else role
        if re.fullmatch(r'(two sum|palindrome|binary search|fibonacci)( in)?',role):
            role=''
        if not role or re.fullmatch(r'(?:basic|dsa|compiler|coding|general|interview|technical|\d+|question|sawal|questions|\s)+',role):
            role=''
        role=re.split(r"\s+\d+(?:[-–]\d+)?\+?\s*(?:years?|yrs?|saal)\b",role)[0]
        if re.fullmatch(r"(?:(?:give me|ask|only|include|prepare|generate|create|make|please|i want|mujhe)\s+)*"+NUM+r"\s+(?:mcqs?|spoken|verbal|coding|sql|objective|written)(?: questions?)?(?: in .*)?",role):
            role=''
        caps={'mern':'MERN','ai':'AI','ml':'ML','qa':'QA','hr':'HR','ui':'UI','ux':'UX','ui/ux':'UI/UX','sde':'SDE','devops':'DevOps','javascript':'JavaScript','ios':'iOS','sql':'SQL','it':'IT'}
        role=' '.join(caps.get(w,w.capitalize()) for w in role.split())
    total=bool(re.search(r'\b(total|overall|poora|pura|entire)\b',s) or
               (stage in ("role","count") and minutes and not re.search(r"each|per question|\bhar\b|every|q\d",s)))
    return dict(role=role,count=n,minutes=minutes,kind=kind,total=total,
                basic=bool(re.search(r'\b(basic|simple|beginner|easy|fresher)\b',s)))

BANK=[
 ('two sum|pair sum','Two Sum','Given an object with nums and target, return two distinct indices whose values sum to target, in ascending order. Each input has exactly one valid pair.',[({'nums':[2,7,11,15],'target':9},[0,1]),({'nums':[3,2,4],'target':6},[1,2]),({'nums':[3,3],'target':6},[0,1])]),
 ('palindrome','Palindrome','Return true if the input string reads the same forwards and backwards. Compare characters exactly.',[('level',True),('ab',False),('',True)]),
 ('reverse.*string|string reverse','Reverse a string','Return the input string in reverse character order.',[('abc','cba'),('',''),('a b','b a')]),
 ('binary search','Binary search','Given {nums, target} with strictly increasing nums, return the index of target, or -1 if absent. Use logarithmic time.',[({'nums':[1,3,5],'target':3},1),({'nums':[],'target':4},-1),({'nums':[1,3],'target':5},-1)]),
 ('duplicate','Detect duplicates','Return true if any integer appears more than once in the input array.',[([1,2,1],True),([],False),([1,2,3],False)]),
 ('max.*subarray|kadane','Maximum subarray','Return the maximum sum of a non-empty contiguous subarray of a non-empty integer array.',[([-2,1,-3,4,-1,2,1,-5,4],6),([-4,-1],-1),([0],0)]),
 ('valid (?:brackets|parentheses)|balanced','Balanced brackets','Given a string of ()[]{} brackets, return true if they are balanced and correctly nested.',[('([])',True),('([)]',False),('',True)]),
 ('sum.*array|array sum','Array sum','Return the sum of the integers in the input array. An empty array has sum zero.',[([2,3,4],9),([],0),([-5,1],-4)]),
 ('factorial','Factorial','Return the factorial of an integer n between 0 and 12 inclusive.',[(5,120),(0,1),(1,1)]),
 ('fibonacci','Fibonacci','Return the nth Fibonacci number, with F(0)=0 and F(1)=1, for 0 to 40.',[(0,0),(1,1),(7,13)]),
 ('sort','Sort numbers','Return the input array of integers sorted in ascending order.',[([10,2,-1],[-1,2,10]),([],[]),([3,3],[3,3])]),
 ('prime','Prime check','Return true if the input integer is prime.',[(11,True),(1,False),(9,False)])
]

def coding(text,index=0,strict=False):
    found=next((b for b in BANK if re.search(b[0],text,re.I)),None)
    if strict and not found: return None
    _,title,prompt,cases=found or BANK[index%len(BANK)]
    return dict(title=title,text=prompt,kind='code',tests=[dict(input=json.dumps(a),expected=json.dumps(b)) for a,b in cases])

TOPICS = {
 'frontend|react|ui engineer':['rendering performance','accessible forms','state management','responsive layouts','browser caching','component testing'],
 'backend|node|api|java developer':['API design','database indexing','caching','concurrent writes','request retries','service monitoring'],
 'data|analytics|sql':['missing data','SQL joins','outliers','data validation','dashboard metrics','sampling bias'],
 'machine learning|ai engineer|ml engineer':['model evaluation','overfitting','data leakage','training data quality','inference cost'],
 'designer|ux':['user interviews','accessibility','usability testing','design handoff','prototyping'],
 'devops|cloud':['deployment rollback','observability','capacity planning','incident response','infrastructure automation'],
 'marketing|sales':['customer segmentation','conversion rates','campaign attribution','customer retention','pricing experiments'],
 'product manager':['feature prioritization','product metrics','customer discovery','roadmap planning','launch risks'],
 'qa|tester|sdet':['test planning','flaky tests','regression coverage','bug reproduction','test automation'],
 'software|developer|engineer':['testing','debugging','version control','data structures','maintainability','performance']
}
def spoken(role,i,basic,brief):
    topics=next((v for k,v in TOPICS.items() if re.search(k,role,re.I)),['day-to-day responsibilities','quality checks','prioritization','stakeholder feedback','collaboration','project delivery'])
    topics=[t for t in topics if t.lower() in brief.lower()] + [t for t in topics if t.lower() not in brief.lower()]
    if i==0 and (basic or not brief.strip()):
        return f'What experience has best prepared you for the {role} role?'
    i=max(0,i-int(basic or not brief.strip()))
    topic=topics[i%len(topics)]
    stems=['How would you explain {} to a new teammate?', 'Can you give a practical example of {}?', 'What is a common mistake in {}?', 'How would you get started with {}?', 'What would you check first when reviewing {}?'] if basic else [
      'As a '+role+', how would you approach {} on a project with a tight deadline?',
      'Tell me about a decision involving {}. What alternatives did you consider?',
      'How would you measure whether your approach to {} worked?',
      'What can go wrong with {}, and how would you spot it early?',
      'How would you handle a disagreement with a teammate about {}?',
      'What would you change about {} as the team grows?']
    return stems[(i+i//len(topics))%len(stems)].format(topic)
