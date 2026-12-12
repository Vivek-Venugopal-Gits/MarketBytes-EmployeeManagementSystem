def twoSum(nums, target):
    di = {}

    for i in range(len(nums)):
        di[nums[i]] = i
    
    for i in range(len(nums)):
        comp = target - nums[i]

        if comp in di and di[comp] != i:
            return ([i, di[comp]])

    return []

#Example 1
nums = [2, 7, 11, 15]
print(twoSum(nums, 9))

nums = [3, 2, 4]
print(twoSum(nums, 6))