using ProjectCook;
using Xunit;

public class RowAutoOffLogicTests
{
    private static RowSplitLogic.RecipeKey Exact(int id) => new RowSplitLogic.RecipeKey(id, 0, null);
    private static RowSplitLogic.RecipeKey Tag(int id, int tier, params int[] tags) => new RowSplitLogic.RecipeKey(id, tier, tags);
    private static RowSplitLogic.RecipeKey[] Keys(params RowSplitLogic.RecipeKey[] keys) => keys;

    [Fact]
    public void Starts_ForAnExactRecipeOverTwoRows()
    {
        Assert.True(RowAutoOff.Starts(Exact(1001), Keys(Exact(1001)), Keys(Exact(6036), Exact(4022))));
    }

    [Fact]
    public void NoStart_WhenThePlanHoldsTheRecipe()
    {
        Assert.False(RowAutoOff.Starts(Exact(3003), Keys(Exact(3003)), Keys(Exact(3003), Exact(3004))));
    }

    [Fact]
    public void NoStart_WhenTheGamesListDoesNotHoldTheRecipe()
    {
        Assert.False(RowAutoOff.Starts(Exact(1001), Keys(Exact(6036)), Keys(Exact(4022))));
    }

    [Fact]
    public void Ends_WhenThePlanHoldsTheRecipeOrAnotherTierOfIt()
    {
        Assert.True(RowAutoOff.Ends(Exact(3003), Keys(Exact(3003)), Keys(Exact(3003), Exact(3004))));
        Assert.True(RowAutoOff.Ends(Tag(10, 2, 1, 2), Keys(Tag(10, 2, 1, 2)), Keys(Tag(11, 1, 2, 1))));
        Assert.False(RowAutoOff.Ends(Exact(1001), Keys(Exact(6036)), Keys(Exact(6036))));
    }

    [Fact]
    public void Starts_WhenTheRowsGiveFewerDishesOfTheRecipe()
    {
        Assert.True(RowAutoOff.Starts(Exact(3002), Keys(Exact(3002), Exact(3002)), Keys(Exact(3002), Exact(4022))));
        Assert.False(RowAutoOff.Starts(Exact(3002), Keys(Exact(3002), Exact(3002)), Keys(Exact(3002), Exact(3002))));
        Assert.True(RowAutoOff.Starts(Tag(5026, 1, 1, 7), Keys(Tag(5026, 1, 1, 7), Tag(6026, 2, 1, 7)), Keys(Tag(7026, 3, 1, 7))));
    }

    [Fact]
    public void Ends_WhenTheRowsGiveAsManyDishesAsTheGamesMatch()
    {
        Assert.False(RowAutoOff.Ends(Exact(3002), Keys(Exact(3002), Exact(3002)), Keys(Exact(3002))));
        Assert.True(RowAutoOff.Ends(Exact(3002), Keys(Exact(3002), Exact(3002)), Keys(Exact(3002), Exact(3002))));
    }

    [Fact]
    public void Starts_ForATagRecipeOfAnotherTierOfTheDish()
    {
        Assert.True(RowAutoOff.Starts(Tag(5004, 2, 7, 1), Keys(Tag(6004, 3, 7, 1)), Keys(Exact(4022))));
    }

    [Fact]
    public void NoStart_WhenThePlanHoldsAnotherTierOfTheDish()
    {
        Assert.False(RowAutoOff.Starts(Tag(5004, 2, 7, 1), Keys(Tag(6004, 3, 7, 1)), Keys(Tag(7004, 1, 7, 1))));
    }

    [Fact]
    public void Active_ForItsOwnerOnly()
    {
        var off = new RowAutoOff();
        Assert.False(off.IsActive(7));
        off.Begin(7, new long[] { 1, 2 });
        Assert.True(off.IsActive(7));
        Assert.False(off.IsActive(8));
    }

    [Fact]
    public void Keep_EndsWhenAnItemLeaves()
    {
        var off = new RowAutoOff();
        off.Begin(7, new long[] { 1, 2 });
        Assert.True(off.Keep(7, new long[] { 1 }, 100));
        Assert.False(off.IsActive(7));
    }

    [Fact]
    public void Keep_StaysWithAnAddedItem()
    {
        var off = new RowAutoOff();
        off.Begin(7, new long[] { 1, 2 });
        Assert.False(off.Keep(7, new long[] { 3, 2, 1 }, 100));
        Assert.True(off.IsActive(7));
    }

    [Fact]
    public void Keep_IgnoresAnotherOwner()
    {
        var off = new RowAutoOff();
        off.Begin(7, new long[] { 1, 2 });
        Assert.False(off.Keep(8, new long[] { 9 }, 100));
        Assert.True(off.IsActive(7));
    }

    // The game moves an item inside the cooking station in two steps, and a refresh can run between them.
    [Fact]
    public void Resume_WhenTheItemIsBackInTheSameFrame()
    {
        var off = new RowAutoOff();
        off.Begin(7, new long[] { 1, 2 });
        off.Keep(7, new long[] { 1 }, 100);
        Assert.False(off.Resume(7, new long[] { 1 }, 100));
        Assert.True(off.Resume(7, new long[] { 2, 1, 3 }, 100));
        Assert.True(off.IsActive(7));
    }

    [Theory]
    [InlineData(7, 101)]
    [InlineData(8, 100)]
    public void NoResume_InALaterFrameOrAtAnotherOwner(long owner, int frame)
    {
        var off = new RowAutoOff();
        off.Begin(7, new long[] { 1, 2 });
        off.Keep(7, new long[] { 1 }, 100);
        Assert.False(off.Resume(owner, new long[] { 1, 2 }, frame));
        Assert.False(off.IsActive(owner));
    }

    [Fact]
    public void NoResume_AfterAClickOrAClear()
    {
        var off = new RowAutoOff();
        off.Begin(7, new long[] { 1 });
        off.Click(7);
        Assert.False(off.Resume(7, new long[] { 1 }, 100));
        off.Begin(7, new long[] { 1 });
        off.Keep(7, new long[0], 100);
        off.Clear();
        Assert.False(off.Resume(7, new long[] { 1 }, 100));
    }

    [Fact]
    public void Begin_AtAnotherOwnerReplacesTheEntry()
    {
        var off = new RowAutoOff();
        off.Begin(7, new long[] { 1 });
        off.Begin(8, new long[] { 2 });
        Assert.False(off.IsActive(7));
        Assert.True(off.IsActive(8));
    }

    [Fact]
    public void Click_EndsAutoOffOfItsOwner()
    {
        var off = new RowAutoOff();
        off.Begin(7, new long[] { 1 });
        Assert.True(off.Click(7));
        Assert.False(off.IsActive(7));
    }

    [Fact]
    public void Click_WithNoAutoOffOfTheOwnerChangesNothing()
    {
        var off = new RowAutoOff();
        Assert.False(off.Click(7));
        off.Begin(7, new long[] { 1 });
        Assert.False(off.Click(8));
        Assert.True(off.IsActive(7));
    }

    [Theory]
    [InlineData("{\"recipeId\":1001}", 1001)]
    [InlineData("{\"other\":1}", 0)]
    [InlineData("not json", 0)]
    [InlineData(null, 0)]
    public void ClickedRecipe_ReadsTheIdOfTheClick(string json, int expected)
    {
        Assert.Equal(expected, RowAutoOff.ClickedRecipe(json));
    }

    [Fact]
    public void Clear_EndsAutoOff()
    {
        var off = new RowAutoOff();
        off.Begin(7, new long[] { 1 });
        off.Clear();
        Assert.False(off.IsActive(7));
    }
}
