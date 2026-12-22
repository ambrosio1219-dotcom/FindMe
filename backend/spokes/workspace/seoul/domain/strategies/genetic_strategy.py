# [추가 12/18] 유전 알고리즘 (Genetic Algorithm, 교수님 08 고급) = 교수님 c68fd6b의 _genetic 그대로
# 배분안 40개로 시작해 150세대 동안 효과(배분 기준) 합이 큰 10개를 부모로 남기고, 섞기(교차)·몇 대 옮기기(돌연변이)로 자식 30개를 만든다
# 시드 42로 고정해서 같은 조건이면 같은 결과가 나온다. 최적해를 보장하지는 않는다
import random

from ..entities.allocation_request import AllocationRequest
from .allocation_strategy import AllocationStrategy


class GeneticStrategy(AllocationStrategy):

    def __init__(self):
        super().__init__()

    def allocate(self, request: AllocationRequest) -> dict[str, int]:
        size, total, low, high = len(request.districts), request.total, request.minimum, request.maximum
        rng = random.Random(42)

        def fitness(added: list[int]) -> float:
            return sum(request.gain(i, x) for i, x in enumerate(added))

        def repair(added: list[int]) -> list[int]:
            # 최소~최대 범위로 자른 뒤, 합이 목표와 같아질 때까지 한 대씩 더하거나 뺀다
            added = [min(max(x, low), high) for x in added]
            while (diff := total - sum(added)) != 0:
                step = 1 if diff > 0 else -1
                candidates = [i for i, x in enumerate(added) if low <= x + step <= high]
                added[rng.choice(candidates)] += step
            return added

        def random_plan() -> list[int]:
            return repair([rng.randint(low, high) for _ in range(size)])

        population = [random_plan() for _ in range(40)]
        for _ in range(150):
            population.sort(key=fitness, reverse=True)
            parents = population[:10]
            children = []
            while len(children) < 30:
                mother, father = rng.sample(parents, 2)
                child = [rng.choice(pair) for pair in zip(mother, father)]
                # 돌연변이: 한 구에서 몇 대를 떼어 다른 구로 옮긴다
                for _ in range(rng.randint(0, 3)):
                    source, target = rng.sample(range(size), 2)
                    moved = rng.randint(1, max(1, total // size // 4))
                    child[source] -= moved
                    child[target] += moved
                children.append(repair(child))
            population = parents + children
        return self.by_name(request, max(population, key=fitness))
