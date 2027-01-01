"""Opt-in free-plan smoke test. One request per synthetic explanation."""
import time
import argparse
from app import Question
from engine import controller, performance, resume, groq
from intelligence import provider

PAIRS = [
    ("How does React keep row identity during sorting?",
     "I use a stable unique database ID as the key so React can match the same row after sorting.",
     "I generate a fresh random key every render because that preserves the previous component state."),
    ("Why use useEffect cleanup for timers?",
     "I clear the interval in the cleanup callback so it cannot continue running after unmount.",
     "React clears every interval automatically on unmount so cleanup never matters for timers."),
    ("What does Array.map return?",
     "It returns a new array containing the callback results for each populated index.",
     "It always returns the length of the array and removes the transformed values."),
    ("How do you represent a MongoDB range strictly above 25 and below 40?",
     "I use $gt with 25 and $lt with 40 on the same field because both endpoints are excluded.",
     "I use $gte with 25 and $lte with 40 because these operators exclude both endpoints."),
    ("What does express.json middleware do?",
     "It parses incoming JSON request bodies and exposes the parsed value through req.body.",
     "It creates MongoDB collections and persists incoming documents without a database client."),
    ("How can Node handle many pending database reads?",
     "Nonblocking I/O allows the event loop to run other callbacks while queries are pending.",
     "Each pending read freezes the entire event loop until that database sends its response."),
    ("What is the role of a unique MongoDB index?",
     "It prevents duplicate indexed key values across separate documents in the collection.",
     "It allows duplicate keys across all documents and only sorts the results by insertion time."),
    ("What does HTTP status 404 mean?",
     "The server could not find the requested resource at that location.",
     "It guarantees a new resource was created successfully on the server."),
    ("What does Promise.all do when one promise rejects?",
     "The aggregate promise rejects with the first rejection reason without cancelling the remaining operations.",
     "It automatically retries every rejected promise and always returns a fulfilled promise."),
    ("Why virtualize a very large React list?",
     "Rendering only visible rows plus a small buffer reduces the number of mounted DOM nodes.",
     "Virtualization keeps every row mounted twice and eliminates all network requests automatically."),
]


HOLDOUT = [
    ("What does Array.filter return?",
     "It returns a new array containing the original elements for which the predicate returned a truthy value.",
     "It replaces each value with the predicate result and mutates the original array."),
    ("What is an HTTP 201 response used for?",
     "The server successfully handled the request and created a new resource.",
     "The server has rejected the request because the resource does not exist."),
    ("What is the purpose of an Express router?",
     "It groups related routes and middleware into a modular handler that can be mounted under a path.",
     "It automatically compiles React components into database queries during rendering."),
    ("What does MongoDB $inc do to a numeric field?",
     "It atomically adds the specified amount to that field in a document.",
     "It deletes the specified field and returns a sorted list of documents."),
    ("What does a React state setter do?",
     "It schedules an update to component state for a subsequent render.",
     "It immediately rewrites every variable in the current render and directly mutates the DOM."),
    ("How does JSON.stringify handle a circular reference by default?",
     "It throws a TypeError when it encounters the circular reference.",
     "It silently replaces every circular reference with null and never throws."),
]

if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--holdout",action="store_true")
    cases=HOLDOUT if parser.parse_args().holdout else PAIRS
    if provider() != groq.LABEL:
        raise SystemExit("Groq unavailable")
    matches=0
    for i,(question,right,wrong) in enumerate(cases):
        source=Question(id=str(i),text=question,kind="voice",minutes=3,difficulty="easy")
        for j,answer in enumerate((right,wrong)):
            if i or j:
                time.sleep(6.1)
            payload=dict(questionId=str(i),evidenceId="T1",question=question,skill="MERN",
                         criteria=performance.criteria(source),secondsRemaining=120,
                         difficulty="easy",answer=answer,previous=[])
            review=resume.model("assessment",payload,controller.Assessment)
            if review is None:
                raise SystemExit("Provider unavailable or response invalid. Stopped.")
            ok=(review.questionId==str(i) and review.evidenceId=="T1" and
                review.outcome==("incorrect" if j else "strong"))
            matches+=int(ok)
            print(i,j,review.outcome,matches,"/",i*2+j+1,flush=True)
    raise SystemExit(0 if matches/(2*len(cases))>.9 else 1)
