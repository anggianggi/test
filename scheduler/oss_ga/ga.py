"""Minimal, deterministic-reproducible GA scaffold; replace adapter/HC inputs with production DB queries."""
import random

def overlap(a,b): return a['day']==b['day'] and a['start'] <= b['start']+b['duration']-1 and b['start'] <= a['start']+a['duration']-1

def fitness(chromosome, activities, rooms):
    score=0
    for i,g in enumerate(chromosome):
        a=activities[i]; room=rooms[g['room']]
        if g['start']+a['duration']-1>12: score+=1
        if room['capacity']<a['students']: score+=1
        if not (room['type']=='COMBINED' or room['type']==a['type'] or a['type']=='COMBINED'): score+=1
        for j in range(i):
            b=activities[j]; h=chromosome[j]
            if overlap(g,h):
                if g['room']==h['room']: score+=1
                if a['class']==b['class']: score+=1
                if set(a['lecturers']) & set(b['lecturers']): score+=1
    return score

def optimize(activities, rooms, population_size=80, generations=150, mutation_rate=.05, seed=1):
    rng=random.Random(seed); room_list=list(rooms)
    if not activities or not room_list: return {'fitness':0,'genes':[],'generations':0}
    def make():
        # Greedy-ish smart initialization: choose best among 30 candidate placements per gene.
        genes=[]
        for i,a in enumerate(activities):
            best=None; best_score=float('inf')
            for _ in range(30):
                candidate={'day':rng.randint(1,5),'start':rng.randint(1,max(1,13-a['duration'])),'duration':a['duration'],'room':rng.randrange(len(room_list))}
                score=fitness(genes+[candidate],activities[:i+1],room_list)
                if score<best_score: best,best_score=candidate,score
                if score==0: break
            genes.append(best)
        return genes
    pop=[make() for _ in range(population_size)]; best=min(pop,key=lambda x:fitness(x,activities,room_list)); best_score=fitness(best,activities,room_list); stagnant=0
    for gen in range(generations):
        ranked=sorted(pop,key=lambda x:fitness(x,activities,room_list)); new=[ [g.copy() for g in c] for c in ranked[:max(1,min(10,population_size))] ]
        while len(new)<population_size:
            parent=min(rng.sample(ranked,min(3,len(ranked))),key=lambda x:fitness(x,activities,room_list)); child=[g.copy() for g in parent]
            for gene in child:
                if rng.random()<mutation_rate:
                    gene['day']=rng.randint(1,5); gene['start']=rng.randint(1,max(1,13-gene['duration'])); gene['room']=rng.randrange(len(room_list))
            # Conflict-directed repair: try alternate placements for conflicting genes.
            for i,g in enumerate(child):
                old=fitness(child,activities,room_list); best_gene=g.copy(); local=old
                for _ in range(10):
                    trial=g.copy(); trial.update(day=rng.randint(1,5),start=rng.randint(1,max(1,13-trial['duration'])),room=rng.randrange(len(room_list)))
                    child[i]=trial; val=fitness(child,activities,room_list)
                    if val<local: local,best_gene=val,trial
                    if val==0: break
                child[i]=best_gene
            new.append(child)
        pop=new; current=min(pop,key=lambda x:fitness(x,activities,room_list)); val=fitness(current,activities,room_list)
        if val<best_score: best,best_score=[g.copy() for g in current],val; stagnant=0
        else: stagnant+=1
        if best_score==0 or stagnant>=50: break
    return {'fitness':best_score,'genes':best,'generations':gen+1}
