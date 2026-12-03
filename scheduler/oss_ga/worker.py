import os, time

def main():
    # Worker scaffold: next implementation step is to claim QUEUED schedule_runs with
    # SELECT ... FOR UPDATE SKIP LOCKED, load assignment/resource constraints, optimize,
    # then persist candidate entries + metrics transactionally.
    print('OSS scheduler worker scaffold ready; DATABASE_URL configured:', bool(os.getenv('DATABASE_URL')))
    while True: time.sleep(30)

if __name__=='__main__': main()
